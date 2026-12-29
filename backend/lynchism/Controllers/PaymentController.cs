using System.Text.Json;
using lynchism.Models;
using lynchism.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace lynchism.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class PaymentController : Controller
    {
        private readonly WayForPayService _wayForPayService;
        private readonly MyDbContext _context;
        private readonly IConfiguration _config;
        private readonly EmailService _emailService;
        private readonly OrderService _orderService;

        public PaymentController(WayForPayService wayForPayService, MyDbContext context, IConfiguration config, EmailService emailService, OrderService orderService)
        {
            _wayForPayService = wayForPayService;
            _context = context;
            _config = config;
            _emailService = emailService;
            _orderService = orderService;
        }

        [HttpGet("wayforpay-params/{orderId}")]
        public async Task<ActionResult> GetWayForPayParams(int orderId, [FromQuery] string? clientUrl = null)
        {
            var order = await _context.Orders
                .Include(o => o.Client)
                .Include(o => o.Products)
                    .ThenInclude(p => p.Product)
                .FirstOrDefaultAsync(o => o.Id == orderId);

            if (order == null)
            {
                return NotFound(new { message = $"Заказ #{orderId} не найден." });
            }

            var request = HttpContext.Request;
            string baseUrl = $"{request.Scheme}://{request.Host}";

            // Динамически определяем URL фронтенда, чтобы редирект возвращал именно туда, откуда оформляли заказ
            string frontendUrl = clientUrl;
            if (string.IsNullOrWhiteSpace(frontendUrl))
            {
                string originHeader = request.Headers["Origin"].ToString();
                string refererHeader = request.Headers["Referer"].ToString();

                if (!string.IsNullOrWhiteSpace(originHeader))
                {
                    frontendUrl = originHeader;
                }
                else if (!string.IsNullOrWhiteSpace(refererHeader) && Uri.TryCreate(refererHeader, UriKind.Absolute, out var refUri))
                {
                    frontendUrl = $"{refUri.Scheme}://{refUri.Authority}";
                }
                else
                {
                    frontendUrl = _config["FrontendUrl"];
                }
            }

            if (string.IsNullOrWhiteSpace(frontendUrl))
            {
                frontendUrl = $"{request.Scheme}://{request.Host}";
            }

            frontendUrl = frontendUrl.TrimEnd('/');

            var paymentData = _wayForPayService.GeneratePaymentData(order, baseUrl, frontendUrl);
            return Ok(paymentData);
        }

        [HttpPost("wayforpay-return")]
        [HttpGet("wayforpay-return")]
        public async Task<IActionResult> WayForPayReturn()
        {
            string frontParam = Request.Query["front"].ToString();
            string frontendUrl = !string.IsNullOrWhiteSpace(frontParam) ? frontParam : null;

            if (string.IsNullOrWhiteSpace(frontendUrl))
            {
                string originHeader = Request.Headers["Origin"].ToString();
                string refererHeader = Request.Headers["Referer"].ToString();

                if (!string.IsNullOrWhiteSpace(originHeader))
                {
                    frontendUrl = originHeader;
                }
                else if (!string.IsNullOrWhiteSpace(refererHeader) && Uri.TryCreate(refererHeader, UriKind.Absolute, out var refUri))
                {
                    frontendUrl = $"{refUri.Scheme}://{refUri.Authority}";
                }
                else
                {
                    frontendUrl = _config["FrontendUrl"];
                }
            }

            if (string.IsNullOrWhiteSpace(frontendUrl))
            {
                frontendUrl = $"{Request.Scheme}://{Request.Host}";
            }

            frontendUrl = frontendUrl.TrimEnd('/');
            string orderRef = "";
            string status = "";
            bool signatureValid = false;

            if (Request.HasFormContentType)
            {
                var form = await Request.ReadFormAsync();
                orderRef = form["orderReference"].ToString();
                status = form["transactionStatus"].ToString();
                signatureValid = _wayForPayService.ValidateCallbackSignature(
                    form["merchantAccount"].ToString(),
                    orderRef,
                    form["amount"].ToString(),
                    form["currency"].ToString(),
                    form["authCode"].ToString(),
                    form["cardPan"].ToString(),
                    status,
                    form["reasonCode"].ToString(),
                    form["merchantSignature"].ToString());
            }

            int orderId = ExtractOrderId(orderRef);

            // Без действительной подписи ничему из запроса не верим: спрашиваем статус у WayForPay
            if (orderId > 0 && !signatureValid)
            {
                status = await _wayForPayService.CheckTransactionStatusAsync(orderRef) ?? "";
            }

            bool isApproved = orderId > 0 && string.Equals(status, "Approved", StringComparison.OrdinalIgnoreCase);
            if (isApproved)
            {
                await MarkOrderPaidAsync(orderId);
            }

            // orderId из query используется только для показа страницы, статус заказа он не меняет
            if (orderId <= 0 && int.TryParse(Request.Query["orderId"], out int qId))
            {
                orderId = qId;
            }

            string suffix = isApproved ? "?paid=1" : $"?status={Uri.EscapeDataString(status)}";
            return Redirect($"{frontendUrl}/confirmation/{(orderId > 0 ? orderId.ToString() : "")}{suffix}");
        }

        public class WayForPayCallbackPayload
        {
            public string? merchantAccount { get; set; }
            public string? orderReference { get; set; }
            public object? amount { get; set; }
            public string? currency { get; set; }
            public string? authCode { get; set; }
            public string? cardPan { get; set; }
            public string? transactionStatus { get; set; }
            public object? reasonCode { get; set; }
            public string? merchantSignature { get; set; }
        }

        [HttpPost("wayforpay-callback")]
        public async Task<ActionResult> WayForPayCallback()
        {
            try
            {
                string requestBody;
                using (var reader = new StreamReader(Request.Body))
                {
                    requestBody = await reader.ReadToEndAsync();
                }

                if (string.IsNullOrWhiteSpace(requestBody))
                {
                    return BadRequest("Empty payload");
                }

                WayForPayCallbackPayload? payload = null;
                try
                {
                    payload = JsonSerializer.Deserialize<WayForPayCallbackPayload>(requestBody, new JsonSerializerOptions
                    {
                        PropertyNameCaseInsensitive = true
                    });
                }
                catch
                {
                    // Fallback in case of form url encoded
                    if (Request.HasFormContentType)
                    {
                        var form = await Request.ReadFormAsync();
                        payload = new WayForPayCallbackPayload
                        {
                            merchantAccount = form["merchantAccount"],
                            orderReference = form["orderReference"],
                            amount = form["amount"],
                            currency = form["currency"],
                            authCode = form["authCode"],
                            cardPan = form["cardPan"],
                            transactionStatus = form["transactionStatus"],
                            reasonCode = form["reasonCode"],
                            merchantSignature = form["merchantSignature"]
                        };
                    }
                }

                if (payload == null || string.IsNullOrWhiteSpace(payload.orderReference))
                {
                    return BadRequest("Invalid callback data");
                }

                string orderRef = payload.orderReference;
                string status = payload.transactionStatus ?? string.Empty;
                string incomingSign = payload.merchantSignature ?? string.Empty;

                bool isValid = _wayForPayService.ValidateCallbackSignature(
                    payload.merchantAccount ?? _wayForPayService.MerchantAccount,
                    orderRef,
                    payload.amount?.ToString() ?? "",
                    payload.currency ?? "USD",
                    payload.authCode ?? "",
                    payload.cardPan ?? "",
                    status,
                    payload.reasonCode?.ToString() ?? "",
                    incomingSign
                );

                if (!isValid)
                {
                    Console.WriteLine($"[WayForPay] Signature mismatch for order {orderRef}");
                    return BadRequest("Invalid signature");
                }

                if (string.Equals(status, "Approved", StringComparison.OrdinalIgnoreCase))
                {
                    // Extract ID from ORDER-123 or ORDER-123-timestamp or raw number
                    int orderId = ExtractOrderId(orderRef);
                    if (orderId > 0)
                    {
                        await MarkOrderPaidAsync(orderId);
                    }
                }

                var responseObj = _wayForPayService.CreateCallbackResponse(orderRef);
                return Ok(responseObj);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[WayForPay Callback Error] {ex.Message}");
                return StatusCode(500, ex.Message);
            }
        }

        /// <summary>
        /// Единственное место, где заказ становится оплаченным.
        /// Вызывать только после проверки подписи или ответа API WayForPay.
        /// </summary>
        private async Task MarkOrderPaidAsync(int orderId)
        {
            var order = await _context.Orders
                .AsNoTracking()
                .Include(o => o.Client)
                .FirstOrDefaultAsync(o => o.Id == orderId);
            if (order == null) return;

            bool isDeposit = new[] { "Cash on Delivery", "COD", "Prepayment", "PreOrder_Deposit", "Deposit" }
                .Contains(order.PaymentMethod, StringComparer.OrdinalIgnoreCase);
            string newStatus = isDeposit ? "Prepaid_Deposit" : "Paid";

            // Атомарный переход: callback и return приходят почти одновременно,
            // письмо и ТТН должны сработать один раз, а отправленный заказ не должен откатываться
            int updated = await _context.Orders
                .Where(o => o.Id == orderId && (o.Status == "Draft" || o.Status == "Pending" || o.Status == "Awaiting_Payment"))
                .ExecuteUpdateAsync(s => s.SetProperty(o => o.Status, newStatus));
            if (updated == 0) return;

            Console.WriteLine($"[WayForPay] Order #{orderId} status set to {newStatus}");
            _orderService.TriggerAsyncNovaPoshtaWaybill(orderId);

            if (order.Client != null && !string.IsNullOrWhiteSpace(order.Client.Email))
            {
                _ = Task.Run(() => _emailService.SendOrderConfirmationEmailAsync(order.Client.Email, order.Client.Name, order.Id, order.Sum));
            }
        }

        private static int ExtractOrderId(string orderRef)
        {
            if (string.IsNullOrWhiteSpace(orderRef)) return 0;
            if (int.TryParse(orderRef, out int directId)) return directId;

            var parts = orderRef.Split('-');
            if (parts.Length >= 2 && int.TryParse(parts[1], out int idFromPart))
            {
                return idFromPart;
            }
            return 0;
        }
    }
}
