
using lynchism.DTO;
using lynchism.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace lynchism.Services
{
    public class OrderService
    {
        private readonly MyDbContext _context;
        private readonly NovaPoshtaService _novaPoshtaService;
        private readonly IServiceScopeFactory _serviceScopeFactory;

        public OrderService(MyDbContext context, NovaPoshtaService novaPoshtaService, IServiceScopeFactory serviceScopeFactory)
        {
            _context = context;
            _novaPoshtaService = novaPoshtaService;
            _serviceScopeFactory = serviceScopeFactory;
        }
        public async Task<List<CartItem>> GetCartItems(int clientId) => await _context.CartItems
            .Include(c => c.Product)
            .Where(x => x.ClientId == clientId)
            .ToListAsync();
        public async Task<List<Order>> GetAll() => await _context.Orders
            .Include(o => o.Products)
             .ThenInclude(oi => oi.Product)
            .Include(o => o.Client)
            .Where(o => o.Status != "Completed")
            .ToListAsync();
        public async Task<Order?> GetOrderByOrderId(int orderId) => await _context.Orders
         .Include(o => o.Products)
             .ThenInclude(oi => oi.Product)
         .Include(o => o.Client)
         .FirstOrDefaultAsync(o => o.Id == orderId);
        public async Task<Order?> GetOrder(int orderId, int clientId) => await _context.Orders
         .Include(o => o.Products)
             .ThenInclude(oi => oi.Product)
         .Include(o => o.Client)
         .FirstOrDefaultAsync(o => o.Id == orderId && o.ClientId == clientId);
        public async Task<decimal> GetSum(int clientId)
        {
            var items = await _context.CartItems
                .Include(c => c.Product)
                .Where(c => c.ClientId == clientId)
                .ToListAsync();
            return items.Sum(c => c.Quantity * c.Product.Price);
        }
        public async Task<List<OrderDTO>> GetOrderByClientId(int id) => await _context.Orders
            .Include(o => o.Products)
                .ThenInclude(oi => oi.Product)
            .Include(o => o.Client)
            .Where(o => o.ClientId == id)
            .OrderByDescending(o => o.DateOfIssuance)
            .Select(o => new OrderDTO
            {
                Id = o.Id,
                Date = o.DateOfIssuance,
                Status = o.Status,
                TotalSum = o.Sum,
                StreetAddress = o.StreetAddress,
                Phone = o.Phone,
                PaymentMethod = o.PaymentMethod,
                Carrier = o.Carrier,
                DeliveryType = o.DeliveryType,
                DeliveryBranch = o.DeliveryBranch,
                DeliveryCity = o.DeliveryCity,
                Country = o.Country,
                ZipCode = o.ZipCode,
                DeliveryCost = o.DeliveryCost,
                PromoCode = o.PromoCode,
                DiscountSum = o.DiscountSum,
                TotalWeight = o.TotalWeight > 0 ? o.TotalWeight : 100,
                TrackingNumber = o.TrackingNumber,
                Items = o.Products.Select(p => new OrderItemDTO
                {
                    ProductId = p.ProductId,
                    ProductName = p.Product.Name,
                    Price = p.Price,
                    Quantity = p.Quantity,
                    Size = p.Size,
                    Color = p.Color,
                    ImageURL = p.Product.ImageURL
                }).ToList()
            })
            .ToListAsync();
        public async Task<Order?> GetOrderById(int id) => await _context.Orders
            .Include(o => o.Client)
            .Include(o => o.Products)
                .ThenInclude(oi => oi.Product) 
            .FirstOrDefaultAsync(o => o.Id == id);
        public async Task<string?> GetOrderStatus(int orderId)
        {
            var order = await _context.Orders
                .FirstOrDefaultAsync(o => o.Id == orderId);
            return order?.Status;
        }
        public async Task<Order?> CreateOrderFromCart([FromBody] CreateOrderDto orderDto, int clientId)
        {
            // За кордон замовлення оформлюється тільки через guest_checkout (там рахується доставка)
            if (!InternationalShipping.IsDomestic(orderDto.Country)) return null;

            using var transaction = await _context.Database.BeginTransactionAsync();

            try
            {
                var cartItems = await GetCartItems(clientId);
                if (!cartItems.Any()) return null;

                foreach (var item in cartItems)
                {
                    var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == item.ProductId);
                    bool isPreOrder = product?.IsPreOrder ?? false;

                    var stockEntry = await _context.ProductSizes
                        .FirstOrDefaultAsync(ps => ps.ProductId == item.ProductId && ps.Size == item.Size);

                    if (!isPreOrder)
                    {
                        if (stockEntry == null || stockEntry.Quantity < item.Quantity)
                        {
                            throw new Exception($"Недостатньо товару на складі: {product?.Name ?? item.ProductId.ToString()} ({item.Size})");
                        }
                        stockEntry.Quantity -= item.Quantity;
                    }
                }


                decimal totalCartSum = await GetSum(clientId);
                decimal discount = 0;
                string? appliedPromo = null;
                if (!string.IsNullOrWhiteSpace(orderDto.PromoCode))
                {
                    var cleanPromo = orderDto.PromoCode.Trim().ToUpperInvariant();
                    var promo = await _context.PromoCodes.FirstOrDefaultAsync(p => p.Code.ToUpper() == cleanPromo);
                    if (promo != null && promo.GetRejectionReason(totalCartSum) == null)
                    {
                        discount = promo.CalculateDiscount(totalCartSum);
                        appliedPromo = promo.Code;
                        promo.UsageCount += 1;
                    }
                }

                decimal deliveryCost = Math.Max(0, orderDto.DeliveryCost);
                bool isCod = string.Equals(orderDto.PaymentMethod, "Cash on Delivery", StringComparison.OrdinalIgnoreCase)
                          || string.Equals(orderDto.PaymentMethod, "COD", StringComparison.OrdinalIgnoreCase)
                          || string.Equals(orderDto.PaymentMethod, "PreOrder_Deposit", StringComparison.OrdinalIgnoreCase);

                if (isCod)
                {
                    // При оплате при получении/предоплате за доставку клиент платит перевозчику сам, сумма заказа только за одежду
                    deliveryCost = 0m;
                }
                else if (string.Equals(orderDto.PaymentMethod, "WayForPay", StringComparison.OrdinalIgnoreCase) && (totalCartSum - discount) >= 2000m)
                {
                    // Бесплатная доставка от 2000 грн при полной онлайн-оплате (WayForPay)
                    deliveryCost = 0m;
                }
                decimal finalSum = Math.Max(0, totalCartSum - discount) + deliveryCost;

                decimal orderTotalWeight = cartItems.Sum(ci => (ci.Product != null && ci.Product.Weight > 0 ? ci.Product.Weight : 100m) * ci.Quantity);
                if (orderTotalWeight <= 0) orderTotalWeight = 100m;

                var order = new Order
                {
                    ClientId = clientId,
                    DateOfIssuance = DateTime.UtcNow,
                    Status = "Draft",
                    StreetAddress = orderDto.StreetAddress,
                    PaymentMethod = orderDto.PaymentMethod,
                    FirstName = orderDto.FirstName,
                    LastName = orderDto.LastName,
                    Phone = orderDto.Phone,
                    Country = orderDto.Country,
                    ZipCode = orderDto.ZipCode,
                    Sum = finalSum,
                    TotalWeight = orderTotalWeight,
                    Carrier = string.IsNullOrWhiteSpace(orderDto.Carrier) ? "Nova Poshta" : orderDto.Carrier,
                    DeliveryType = string.IsNullOrWhiteSpace(orderDto.DeliveryType) ? "Warehouse" : orderDto.DeliveryType,
                    DeliveryBranch = orderDto.DeliveryBranch,
                    DeliveryCity = orderDto.DeliveryCity,
                    DeliveryCost = deliveryCost,
                    PromoCode = appliedPromo,
                    DiscountSum = discount,
                    Products = cartItems.Select(ci => new OrderItem
                    {
                        ProductId = ci.ProductId,
                        Quantity = ci.Quantity,
                        Size = ci.Size,
                        Color = ci.Color ?? string.Empty,
                        Price = ci.Product.Price,
                        Product = ci.Product
                    }).ToList()
                };
                _context.Orders.Add(order);
                _context.CartItems.RemoveRange(cartItems);

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                // ТТН створюється ТІЛЬКИ після успішної оплати замовлення (в PaymentController)
                return order;
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                Console.WriteLine($"Ошибка при создании заказа: {ex.Message}");
                return null;
            }

        }
        public async Task<bool> DeleteOrder(int id)
        {
            var order = await _context.Orders
                .Include(o => o.Products)
                    .ThenInclude(p => p.Product)
                .FirstOrDefaultAsync(c => c.Id == id);

            if (order == null) return false;

            // Возврат товара на склад при удалении/отмене незавершенного заказа
            if (order.Products != null)
            {
                foreach (var item in order.Products)
                {
                    if (item.Product != null && !item.Product.IsPreOrder)
                    {
                        string cleanSize = string.IsNullOrWhiteSpace(item.Size) ? "ONE SIZE" : item.Size.Trim();
                        var stock = await _context.ProductSizes
                            .FirstOrDefaultAsync(ps => ps.ProductId == item.ProductId && ps.Size.ToLower() == cleanSize.ToLower());
                        if (stock != null)
                        {
                            stock.Quantity += item.Quantity;
                        }
                    }
                }
            }

            _context.Orders.Remove(order);
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<(Order? order, bool clientCreated, string? error, string? trackingNumber, string? ttnError)> CreateGuestOrderAsync(CreateGuestOrderDto dto, EmailService emailService)
        {
            if (string.IsNullOrWhiteSpace(dto.Email))
            {
                return (null, false, "Email is required", null, null);
            }

            if (dto.Items == null || !dto.Items.Any())
            {
                return (null, false, "Cart items cannot be empty", null, null);
            }

            // За кордон: лише відомі напрямки й лише повна онлайн-оплата (накладеного платежу там немає)
            (InternationalShipping.Destination Destination, InternationalShipping.Option Option)? abroad = null;
            if (!InternationalShipping.IsDomestic(dto.Country))
            {
                abroad = InternationalShipping.Find(dto.Country, dto.Carrier);
                if (abroad == null)
                    return (null, false, "Доставка в цю країну обраною поштою поки недоступна.", null, null);
                if (!string.Equals(dto.PaymentMethod, "WayForPay", StringComparison.OrdinalIgnoreCase))
                    return (null, false, "Для доставки за кордон доступна лише повна онлайн-оплата.", null, null);
                if (string.IsNullOrWhiteSpace(dto.ZipCode) || string.IsNullOrWhiteSpace(dto.DeliveryCity) || string.IsNullOrWhiteSpace(dto.StreetAddress))
                    return (null, false, "Вкажіть місто, поштовий індекс та адресу.", null, null);
            }

            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                string normEmail = dto.Email.Trim().ToLower();
                var client = await _context.Clients.FirstOrDefaultAsync(c => c.Email.ToLower() == normEmail);
                bool clientCreated = false;
                string? generatedPassword = null;

                if (client == null)
                {
                    generatedPassword = emailService.GenerateSecurePassword();
                    client = new Client
                    {
                        Name = $"{dto.FirstName} {dto.LastName}".Trim(),
                        Email = normEmail,
                        PasswordHash = BCrypt.Net.BCrypt.HashPassword(generatedPassword),
                        Role = "Client",
                        AvatarUrl = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=500&q=80"
                    };
                    if (string.IsNullOrWhiteSpace(client.Name)) client.Name = normEmail.Split('@')[0];

                    _context.Clients.Add(client);
                    await _context.SaveChangesAsync();
                    clientCreated = true;
                }

                var orderItems = new List<OrderItem>();
                decimal totalSum = 0;
                decimal guestTotalWeight = 0;

                foreach (var item in dto.Items)
                {
                    var product = await _context.Products.FirstOrDefaultAsync(p => p.Id == item.ProductId);
                    if (product == null)
                    {
                        throw new Exception($"Товар с ID {item.ProductId} не найден.");
                    }

                    decimal itemWeight = product.Weight > 0 ? product.Weight : 100m;
                    guestTotalWeight += itemWeight * item.Quantity;

                    string cleanItemSize = string.IsNullOrWhiteSpace(item.Size) ? "ONE SIZE" : item.Size.Trim();
                    var stockEntry = await _context.ProductSizes
                        .FirstOrDefaultAsync(ps => ps.ProductId == item.ProductId && ps.Size.ToLower() == cleanItemSize.ToLower());

                    bool isPreOrder = product.IsPreOrder;

                    if (!isPreOrder)
                    {
                        var allProductSizes = await _context.ProductSizes.Where(ps => ps.ProductId == item.ProductId).ToListAsync();
                        if (allProductSizes.Any())
                        {
                            if (stockEntry == null || stockEntry.Quantity < item.Quantity)
                            {
                                throw new Exception($"Недостатньо товару '{product.Name}' розміру {cleanItemSize} на складі.");
                            }
                            stockEntry.Quantity -= item.Quantity;
                        }
                    }
                    decimal itemTotal = product.Price * item.Quantity;
                    totalSum += itemTotal;

                    orderItems.Add(new OrderItem
                    {
                        ProductId = item.ProductId,
                        Quantity = item.Quantity,
                        Size = item.Size,
                        Color = item.Color ?? string.Empty,
                        Price = product.Price,
                        Product = product
                    });
                }

                decimal discount = 0;
                string? appliedPromo = null;
                if (!string.IsNullOrWhiteSpace(dto.PromoCode))
                {
                    var cleanPromo = dto.PromoCode.Trim().ToUpperInvariant();
                    var promo = await _context.PromoCodes.FirstOrDefaultAsync(p => p.Code.ToUpper() == cleanPromo);
                    string? rejection = promo?.GetRejectionReason(totalSum);
                    if (rejection != null) throw new Exception(rejection);
                    if (promo != null)
                    {
                        discount = promo.CalculateDiscount(totalSum);
                        appliedPromo = promo.Code;
                        promo.UsageCount += 1;
                    }
                }

                decimal deliveryCost = Math.Max(0, dto.DeliveryCost);
                bool isCod = string.Equals(dto.PaymentMethod, "Cash on Delivery", StringComparison.OrdinalIgnoreCase)
                          || string.Equals(dto.PaymentMethod, "COD", StringComparison.OrdinalIgnoreCase)
                          || string.Equals(dto.PaymentMethod, "PreOrder_Deposit", StringComparison.OrdinalIgnoreCase);

                if (isCod)
                {
                    // При оплате при получении/предоплате доставку клиент оплачивает сам при получении, сумма заказа чисто за одежду
                    deliveryCost = 0m;
                }
                else if (string.Equals(dto.PaymentMethod, "WayForPay", StringComparison.OrdinalIgnoreCase) && (totalSum - discount) >= 2000m)
                {
                    // Бесплатная доставка от 2000 грн при полной онлайн-оплате (WayForPay)
                    deliveryCost = 0m;
                }
                // Ціну міжнародної доставки визначає сервер; безкоштовна доставка діє тільки по Україні
                if (abroad != null) deliveryCost = abroad.Value.Option.CostUah;
                decimal finalSum = Math.Max(0, totalSum - discount) + deliveryCost;

                var order = new Order
                {
                    ClientId = client.Id,
                    DateOfIssuance = DateTime.UtcNow,
                    Status = "Draft",
                    StreetAddress = dto.StreetAddress,
                    PaymentMethod = dto.PaymentMethod,
                    FirstName = dto.FirstName,
                    LastName = dto.LastName,
                    Phone = dto.Phone,
                    Country = abroad?.Destination.Country ?? InternationalShipping.Domestic,
                    ZipCode = dto.ZipCode,
                    Sum = finalSum,
                    TotalWeight = guestTotalWeight > 0 ? guestTotalWeight : 100m,
                    Carrier = abroad?.Option.Carrier ?? (string.IsNullOrWhiteSpace(dto.Carrier) ? "Nova Poshta" : dto.Carrier),
                    DeliveryType = string.IsNullOrWhiteSpace(dto.DeliveryType) ? "Warehouse" : dto.DeliveryType,
                    DeliveryBranch = dto.DeliveryBranch,
                    DeliveryCity = dto.DeliveryCity,
                    DeliveryCost = deliveryCost,
                    PromoCode = appliedPromo,
                    DiscountSum = discount,
                    Products = orderItems
                };

                _context.Orders.Add(order);

                // Очищаємо кошик користувача в базі даних, якщо він був зареєстрований
                var existingCartItems = await _context.CartItems.Where(ci => ci.ClientId == client.Id).ToListAsync();
                if (existingCartItems.Any())
                {
                    _context.CartItems.RemoveRange(existingCartItems);
                }

                await _context.SaveChangesAsync();
                await transaction.CommitAsync();

                // ТТН створюється СУВОРО ТІЛЬКИ після успішної оплати замовлення (в PaymentController)
                return (order, clientCreated, null, null, null);
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                Console.WriteLine($"[ORDER ERROR]: {ex.Message}");
                return (null, false, ex.Message, null, null);
            }
        }

        /// <summary>
        /// Створює реальну ТТН у Новій Пошті для замовлення.
        /// Якщо API повертає помилку — фіксує її без створення фіктивних/фейкових номерів!
        /// </summary>
        public async Task<CreateWaybillResultDto?> TryCreateNovaPoshtaWaybillInternalAsync(Order order)
        {
            if (string.Equals(order.Carrier, "Nova Poshta", StringComparison.OrdinalIgnoreCase) ||
                string.IsNullOrWhiteSpace(order.Carrier) ||
                order.Carrier.Contains("Nova", StringComparison.OrdinalIgnoreCase) ||
                order.Carrier.Contains("Нова", StringComparison.OrdinalIgnoreCase))
            {
                // Якщо ТТН вже створено — не дублюємо
                if (!string.IsNullOrWhiteSpace(order.TrackingNumber)) return null;

                // Завантажуємо продукти, якщо вони не були завантажені
                if (order.Products == null || order.Products.Any(p => p.Product == null))
                {
                    await _context.Entry(order).Collection(o => o.Products).Query().Include(p => p.Product).LoadAsync();
                }

                // Розрахунок післяплати (COD / залишок 50% вартості замовлення)
                decimal redeliveryMoney = 0m;
                bool isPreOrderDeposit = string.Equals(order.PaymentMethod, "PreOrder_Deposit", StringComparison.OrdinalIgnoreCase);
                bool isCod = string.Equals(order.PaymentMethod, "Cash on Delivery", StringComparison.OrdinalIgnoreCase)
                          || string.Equals(order.PaymentMethod, "COD", StringComparison.OrdinalIgnoreCase)
                          || string.Equals(order.PaymentMethod, "Prepayment", StringComparison.OrdinalIgnoreCase);

                if (isPreOrderDeposit)
                {
                    bool hasPreOrder = order.Products != null && order.Products.Any(p => p.Product != null && p.Product.IsPreOrder);
                    decimal preOrderSum = (hasPreOrder && order.Products != null)
                        ? order.Products.Where(p => p.Product != null && p.Product.IsPreOrder).Sum(p => p.Price * p.Quantity)
                        : 0m;
                    decimal preOrderDeposit = Math.Round(preOrderSum * 0.5m, 0);
                    redeliveryMoney = Math.Max(0m, order.Sum - preOrderDeposit);
                }
                else if (isCod)
                {
                    redeliveryMoney = Math.Max(0m, order.Sum - 150m);
                }

                var waybill = await _novaPoshtaService.CreateWaybillAsync(new CreateWaybillRequestDto
                {
                    OrderId = order.Id,
                    RecipientPhone = order.Phone,
                    RecipientFirstName = order.FirstName,
                    RecipientLastName = order.LastName,
                    RecipientCity = order.DeliveryCity,
                    RecipientAddressOrBranch = order.DeliveryBranch ?? order.StreetAddress,
                    WeightGrams = order.TotalWeight > 0 ? order.TotalWeight : 100m,
                    DeclaredValue = order.Sum > 0 ? order.Sum : 100m,
                    RedeliveryMoney = redeliveryMoney > 0 ? redeliveryMoney : null
                });

                if (waybill != null && waybill.Success && !string.IsNullOrWhiteSpace(waybill.TrackingNumber))
                {
                    order.TrackingNumber = waybill.TrackingNumber;
                    await _context.SaveChangesAsync();
                    Console.WriteLine($"[AUTO-TTN]: Waybill {waybill.TrackingNumber} successfully created for Order #{order.Id} (Redelivery: {redeliveryMoney} UAH)");
                }
                else
                {
                    Console.WriteLine($"[AUTO-TTN ERROR for Order #{order.Id}]: {waybill?.Message}");
                }

                return waybill;
            }

            return null;
        }

        /// <summary>
        /// Асинхронне фонове формування ТТН Нової Пошти після успішної оплати замовлення (якщо ще не створена).
        /// Не блокує клієнта, виконується в ізольованому скоупі.
        /// Суворе правило: 1 замовлення = 1 ТТН.
        /// </summary>
        public void TriggerAsyncNovaPoshtaWaybill(int orderId)
        {
            if (orderId <= 0) return;

            Task.Run(async () =>
            {
                try
                {
                    using var scope = _serviceScopeFactory.CreateScope();
                    var db = scope.ServiceProvider.GetRequiredService<MyDbContext>();
                    var npService = scope.ServiceProvider.GetRequiredService<NovaPoshtaService>();

                    var order = await db.Orders
                        .Include(o => o.Products)
                            .ThenInclude(p => p.Product)
                        .FirstOrDefaultAsync(o => o.Id == orderId);

                    if (order == null)
                    {
                        Console.WriteLine($"[ASYNC-TTN]: Order #{orderId} not found.");
                        return;
                    }

                    // 1 замовлення = 1 ТТН: якщо ТТН вже існує, нічого повторно не робимо
                    if (!string.IsNullOrWhiteSpace(order.TrackingNumber))
                    {
                        Console.WriteLine($"[ASYNC-TTN]: Order #{orderId} already has TTN {order.TrackingNumber}. Skipping.");
                        return;
                    }

                    // Укрпошта, Meest і закордон оформлюються вручну: накладна Нової Пошти тут була б зайвою
                    bool novaPoshtaOrder = string.IsNullOrWhiteSpace(order.Carrier) ||
                        order.Carrier.Contains("Nova", StringComparison.OrdinalIgnoreCase) ||
                        order.Carrier.Contains("Нова", StringComparison.OrdinalIgnoreCase);
                    if (!novaPoshtaOrder || !InternationalShipping.IsDomestic(order.Country)) return;

                    // Розрахунок післяплати (COD / залишок 50% вартості замовлення)
                    decimal redeliveryMoney = 0m;
                    bool isPreOrderDeposit = string.Equals(order.PaymentMethod, "PreOrder_Deposit", StringComparison.OrdinalIgnoreCase);
                    bool isCod = string.Equals(order.PaymentMethod, "Cash on Delivery", StringComparison.OrdinalIgnoreCase)
                              || string.Equals(order.PaymentMethod, "COD", StringComparison.OrdinalIgnoreCase)
                              || string.Equals(order.PaymentMethod, "Prepayment", StringComparison.OrdinalIgnoreCase);

                    if (isPreOrderDeposit)
                    {
                        bool hasPreOrder = order.Products != null && order.Products.Any(p => p.Product != null && p.Product.IsPreOrder);
                        decimal preOrderSum = (hasPreOrder && order.Products != null)
                            ? order.Products.Where(p => p.Product != null && p.Product.IsPreOrder).Sum(p => p.Price * p.Quantity)
                            : 0m;
                        decimal preOrderDeposit = preOrderSum > 0
                            ? Math.Max(1m, Math.Round(preOrderSum * 0.5m, 0, MidpointRounding.AwayFromZero))
                            : 0m;
                        redeliveryMoney = Math.Max(0m, order.Sum - preOrderDeposit);
                    }
                    else if (isCod)
                    {
                        redeliveryMoney = Math.Max(0m, order.Sum - 150m);
                    }

                    var waybill = await npService.CreateWaybillAsync(new CreateWaybillRequestDto
                    {
                        OrderId = order.Id,
                        RecipientPhone = order.Phone,
                        RecipientFirstName = order.FirstName,
                        RecipientLastName = order.LastName,
                        RecipientCity = order.DeliveryCity,
                        RecipientAddressOrBranch = order.DeliveryBranch ?? order.StreetAddress,
                        WeightGrams = order.TotalWeight > 0 ? order.TotalWeight : 100m,
                        DeclaredValue = order.Sum > 0 ? order.Sum : 100m,
                        RedeliveryMoney = redeliveryMoney > 0 ? redeliveryMoney : null
                    });

                    if (waybill != null && waybill.Success && !string.IsNullOrWhiteSpace(waybill.TrackingNumber))
                    {
                        Console.WriteLine($"[ASYNC-TTN SUCCESS]: Waybill {waybill.TrackingNumber} linked to Order #{order.Id}");
                    }
                    else
                    {
                        Console.WriteLine($"[ASYNC-TTN NOTICE]: Could not create TTN for Order #{order.Id}: {waybill?.Message}");
                    }
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"[ASYNC-TTN ERROR]: Error generating TTN for Order #{orderId}: {ex.Message}");
                }
            });
        }
        
        /// <summary>
        /// Трек-номер, внесений вручну (міжнародні відправлення, Укрпошта, Meest).
        /// Замовлення вважається відправленим — лист покупцю надішле OrderNotifier.
        /// </summary>
        public async Task<Order?> SetTrackingNumber(int orderId, string trackingNumber)
        {
            var order = await GetOrderById(orderId);
            if (order == null) return null;

            order.TrackingNumber = trackingNumber;
            if (order.Status != "Completed") order.Status = "Shipped";

            await _context.SaveChangesAsync();
            return order;
        }

        public async Task<Order?> UpdateOrderStatus(int orderId, string newStatus)
        {
            var order = await GetOrderById(orderId);
            if (order == null) return null;

            order.Status = newStatus;

            await _context.SaveChangesAsync();
            return order;
        }
        /// <summary>
        /// Оплаченные заказы за последние дни. По дням их раскладывает браузер —
        /// в часовом поясе того, кто смотрит.
        /// </summary>
        public async Task<SalesStatsDTO> GetSalesStats(int days)
        {
            var since = DateTime.UtcNow.AddDays(-days);
            var sold = new[] { "Paid", "Prepaid_Deposit", "Processing", "Shipped", "Completed" };
            var orders = _context.Orders.AsNoTracking()
                .Where(o => o.DateOfIssuance >= since && sold.Contains(o.Status));

            var items = await orders
                .SelectMany(o => o.Products)
                .Select(i => new { i.ProductId, i.Product.Name, i.Quantity, i.Price })
                .ToListAsync();

            return new SalesStatsDTO
            {
                Orders = await orders.Select(o => new SaleDTO { Date = o.DateOfIssuance, Sum = o.Sum }).ToListAsync(),
                Top = items.GroupBy(i => new { i.ProductId, i.Name })
                    .Select(g => new TopProductDTO
                    {
                        ProductId = g.Key.ProductId,
                        Name = g.Key.Name,
                        Quantity = g.Sum(i => i.Quantity),
                        Sum = g.Sum(i => i.Price * i.Quantity)
                    })
                    .OrderByDescending(p => p.Quantity).ThenByDescending(p => p.Sum)
                    .Take(5)
                    .ToList()
            };
        }

        public async Task<PagedResult<OrderDTO>> GetAllOrdersPaged(int page, int pageSize, string? statusFilter = null, string? search = null)
        {
            var query = _context.Orders
                .Include(o => o.Products).ThenInclude(oi => oi.Product)
                .Include(o => o.Client)
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(statusFilter) && !string.Equals(statusFilter, "ALL", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(o => o.Status == statusFilter);
            }
            else
            {
                // По умолчанию скрываем черновики (Draft) и отмененные (Cancelled)
                query = query.Where(o => o.Status != "Cancelled" && o.Status != "Draft");
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var text = search.Trim().TrimStart('#');
                var like = $"%{text}%";
                int.TryParse(text, out var id);
                query = query.Where(o => o.Id == id
                    || EF.Functions.ILike(o.LastName, like) || EF.Functions.ILike(o.FirstName, like)
                    || EF.Functions.ILike(o.Phone, like) || EF.Functions.ILike(o.TrackingNumber!, like));
            }

            query = query.OrderByDescending(o => o.DateOfIssuance);

            var totalCount = await query.CountAsync();
            var orders = await query
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(o => new OrderDTO
                {
                    Id = o.Id,
                    Date = o.DateOfIssuance,
                    Status = o.Status,
                    TotalSum = o.Sum,
                    StreetAddress = o.StreetAddress,
                    Phone = o.Phone,
                    FirstName = o.FirstName,
                    LastName = o.LastName,
                    Email = o.Client.Email,
                    PaymentMethod = o.PaymentMethod,
                    Carrier = o.Carrier,
                    DeliveryType = o.DeliveryType,
                    DeliveryBranch = o.DeliveryBranch,
                    DeliveryCity = o.DeliveryCity,
                    Country = o.Country,
                    ZipCode = o.ZipCode,
                    DeliveryCost = o.DeliveryCost,
                    PromoCode = o.PromoCode,
                    DiscountSum = o.DiscountSum,
                    TotalWeight = o.TotalWeight > 0 ? o.TotalWeight : 100,
                    TrackingNumber = o.TrackingNumber,
                    Items = o.Products.Select(p => new OrderItemDTO
                    {
                        ProductId = p.ProductId,
                        ProductName = p.Product.Name,
                        Price = p.Price,
                        Quantity = p.Quantity,
                        Size = p.Size,
                        Color = p.Color
                    }).ToList()
                })
                .ToListAsync();

            return new PagedResult<OrderDTO> 
            { 
                Items = orders, 
                TotalCount = totalCount,
                CurrentPage = page,
                PageSize = pageSize
            };
        }
    }
}
