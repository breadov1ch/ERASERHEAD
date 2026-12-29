using System.Net;
using lynchism.Models;
using Microsoft.EntityFrameworkCore;

namespace lynchism.Services
{
    /// <summary>
    /// Письма покупателю о посылке: «відправлено, ось ТТН» и «прибуло у відділення».
    /// Статус берётся из отслеживания Новой Почты: сама накладная создаётся сразу после оплаты,
    /// когда посылка ещё никуда не поехала.
    /// </summary>
    public class OrderNotifier : BackgroundService
    {
        private const int MaxAttempts = 5;
        private static readonly string[] SkipStatuses = { "Draft", "Pending", "Awaiting_Payment", "Cancelled", "Completed" };

        private readonly IServiceScopeFactory _scopes;
        private readonly IConfiguration _config;

        public OrderNotifier(IServiceScopeFactory scopes, IConfiguration config)
        {
            _scopes = scopes;
            _config = config;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(_config.GetValue("OrderNotifier:IntervalSeconds", 600)));
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try { await NotifyAsync(stoppingToken); }
                catch (Exception ex) { Console.WriteLine($"[ORDER_NOTIFY]: {ex.Message}"); }
            }
        }

        public async Task NotifyAsync(CancellationToken ct)
        {
            using var scope = _scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<MyDbContext>();
            var email = scope.ServiceProvider.GetRequiredService<EmailService>();
            var novaPoshta = scope.ServiceProvider.GetRequiredService<NovaPoshtaService>();

            var since = DateTime.UtcNow.AddDays(-60);
            var orders = await db.Orders
                .Include(o => o.Client)
                .Where(o => o.TrackingNumber != null && o.TrackingNumber != ""
                    && o.ArrivedEmailAt == null
                    && o.StatusEmailAttempts < MaxAttempts
                    && o.DateOfIssuance > since
                    && !SkipStatuses.Contains(o.Status))
                .OrderByDescending(o => o.Id)
                .Take(200)
                .ToListAsync(ct);

            foreach (var order in orders)
            {
                // Чужие номера (Укрпошта, Meest) мы не отслеживаем: номер вводит админ, письмо одно — об отправке
                if (!IsNovaPoshta(order.TrackingNumber!))
                {
                    if (await SendAsync(email, order, arrived: false))
                        order.ShippedEmailAt = order.ArrivedEmailAt = DateTime.UtcNow;
                    else
                        order.StatusEmailAttempts++;
                    await db.SaveChangesAsync(ct);
                    continue;
                }

                var tracking = await novaPoshta.TrackDocumentAsync(order.TrackingNumber!, order.Phone);
                if (!tracking.Success || tracking.IsSimulated) continue;

                if (tracking.CurrentStep >= 4)
                {
                    // Уже получена — писать не о чем
                    order.ShippedEmailAt ??= DateTime.UtcNow;
                    order.ArrivedEmailAt = DateTime.UtcNow;
                }
                else if (tracking.CurrentStep == 3 || (tracking.CurrentStep == 2 && order.ShippedEmailAt == null))
                {
                    var arrived = tracking.CurrentStep == 3;
                    if (await SendAsync(email, order, arrived))
                    {
                        order.ShippedEmailAt ??= DateTime.UtcNow;
                        if (arrived) order.ArrivedEmailAt = DateTime.UtcNow;
                        order.StatusEmailAttempts = 0;
                    }
                    else
                    {
                        order.StatusEmailAttempts++;
                    }
                }
                else continue;

                await db.SaveChangesAsync(ct);
            }
        }

        // Номер Новой Почты — 14 цифр. По названию перевозчика судить нельзя: оно приходит
        // с сайта на языке покупателя и не всегда совпадает с тем, где создана накладная.
        private static bool IsNovaPoshta(string ttn) => ttn.Trim().Length == 14 && ttn.Trim().All(char.IsDigit);

        private Task<bool> SendAsync(EmailService email, Order order, bool arrived)
        {
            var site = (_config["FrontendUrl"] ?? Environment.GetEnvironmentVariable("FRONTEND_URL") ?? "").TrimEnd('/');
            var name = WebUtility.HtmlEncode(order.FirstName);
            var ttn = WebUtility.HtmlEncode(order.TrackingNumber);
            var branch = WebUtility.HtmlEncode($"{order.DeliveryCity} {order.DeliveryBranch}".Trim());

            var subject = arrived
                ? $"ERASERHEAD: замовлення #{order.Id} прибуло у відділення"
                : $"ERASERHEAD: замовлення #{order.Id} відправлено, ТТН {order.TrackingNumber}";
            var text = arrived
                ? $"ваше замовлення <b>#{order.Id}</b> чекає на вас{(branch.Length > 0 ? $": {branch}" : "")}. Огляньте річ у відділенні перед отриманням."
                : $"ваше замовлення <b>#{order.Id}</b> вже в дорозі.";

            var links = "";
            if (IsNovaPoshta(order.TrackingNumber!))
                links += $"<p><a href=\"https://novaposhta.ua/tracking/{Uri.EscapeDataString(order.TrackingNumber!)}\">Відстежити посилку</a></p>";
            if (site.Length > 0)
                links += $"<p><a href=\"{site}/profile\">Мої замовлення</a></p>";

            return email.SendEmailAsync(order.Client.Email, subject,
                $"<h2>ERASERHEAD</h2><p>{name}, {text}</p><p>Номер ТТН: <b>{ttn}</b></p>{links}");
        }
    }
}
