using System.Net;
using Microsoft.EntityFrameworkCore;

namespace lynchism.Services
{
    /// <summary>
    /// Раз в несколько минут проверяет, не появились ли размеры, о которых просили сообщить.
    /// Проверка по расписанию ловит пополнение склада любым способом.
    /// </summary>
    public class StockNotifier : BackgroundService
    {
        private const int MaxAttempts = 5;

        private readonly IServiceScopeFactory _scopes;
        private readonly IConfiguration _config;

        public StockNotifier(IServiceScopeFactory scopes, IConfiguration config)
        {
            _scopes = scopes;
            _config = config;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(_config.GetValue("StockNotifier:IntervalSeconds", 300)));
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try { await NotifyAsync(stoppingToken); }
                catch (Exception ex) { Console.WriteLine($"[STOCK_NOTIFY]: {ex.Message}"); }
            }
        }

        private async Task NotifyAsync(CancellationToken ct)
        {
            using var scope = _scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<MyDbContext>();
            var email = scope.ServiceProvider.GetRequiredService<EmailService>();

            var ready = await (
                from r in db.StockRequests
                where r.NotifiedAt == null && r.Attempts < MaxAttempts
                join p in db.Products on r.ProductId equals p.Id
                where db.ProductSizes.Any(s => s.ProductId == r.ProductId && s.Size == r.Size && s.Quantity > 0)
                select new { Request = r, p.Name }
            ).Take(50).ToListAsync(ct);

            var site = (_config["FrontendUrl"] ?? Environment.GetEnvironmentVariable("FRONTEND_URL") ?? "").TrimEnd('/');

            foreach (var item in ready)
            {
                var name = WebUtility.HtmlEncode(item.Name);
                var size = WebUtility.HtmlEncode(item.Request.Size);
                var link = site.Length > 0
                    ? $"<p><a href=\"{site}/product/{item.Request.ProductId}?size={Uri.EscapeDataString(item.Request.Size)}\">Переглянути річ</a></p>"
                    : "";
                var sent = await email.SendEmailAsync(item.Request.Email, $"ERASERHEAD: {item.Name} ({item.Request.Size}) знову в наявності",
                    $"<h2>ERASERHEAD</h2><p>Ви просили повідомити: <b>{name}</b>, розмір <b>{size}</b> знову в наявності.</p>{link}");

                item.Request.Attempts++;
                if (sent) item.Request.NotifiedAt = DateTime.UtcNow;
                await db.SaveChangesAsync(ct);
            }
        }
    }
}
