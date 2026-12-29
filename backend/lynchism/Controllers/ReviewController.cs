using System.Security.Claims;
using lynchism.Models;
using lynchism.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace lynchism.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class ReviewController : ControllerBase
    {
        private const int MaxPhotos = 3;
        private const long MaxPhotoBytes = 5 * 1024 * 1024;
        private static readonly string[] BoughtStatuses = { "Paid", "Shipped", "Completed" };

        private readonly MyDbContext _context;
        private readonly MediaService _media;
        private readonly IWebHostEnvironment _env;

        public ReviewController(MyDbContext context, MediaService media, IWebHostEnvironment env)
        {
            _context = context;
            _media = media;
            _env = env;
        }

        private int? ClientId => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

        private Task<bool> HasBought(int clientId, int productId) => _context.Orders.AnyAsync(o =>
            o.ClientId == clientId && BoughtStatuses.Contains(o.Status) && o.Products.Any(i => i.ProductId == productId));

        [HttpGet("product/{productId:int}")]
        public async Task<IActionResult> ForProduct(int productId) => Ok(await _context.Reviews
            .Where(r => r.ProductId == productId && r.IsApproved)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new { r.Id, r.AuthorName, r.Rating, r.Text, r.Photos, r.CreatedAt })
            .Take(100)
            .ToListAsync());

        [Authorize]
        [HttpGet("eligibility/{productId:int}")]
        public async Task<IActionResult> Eligibility(int productId)
        {
            if (ClientId is not int clientId) return Unauthorized();
            var reviewed = await _context.Reviews.AnyAsync(r => r.ClientId == clientId && r.ProductId == productId);
            return Ok(new { canReview = !reviewed && await HasBought(clientId, productId), alreadyReviewed = reviewed });
        }

        [Authorize]
        [HttpPost]
        [RequestSizeLimit(17 * 1024 * 1024)]
        public async Task<IActionResult> Create([FromForm] int productId, [FromForm] int rating, [FromForm] string? text, [FromForm] List<IFormFile>? photos)
        {
            if (ClientId is not int clientId) return Unauthorized();
            text = (text ?? "").Trim();
            photos ??= new();
            if (rating < 1 || rating > 5 || text.Length > 1000 || photos.Count > MaxPhotos)
                return BadRequest(new { message = "Invalid review" });
            if (!await HasBought(clientId, productId)) return Forbid();
            if (await _context.Reviews.AnyAsync(r => r.ClientId == clientId && r.ProductId == productId))
                return Conflict(new { message = "Already reviewed" });

            // Сначала проверяем все файлы, чтобы не сохранить половину
            foreach (var photo in photos)
                if (photo.Length > MaxPhotoBytes || !await IsImage(photo))
                    return BadRequest(new { message = "Only JPG, PNG or WEBP up to 5 MB" });

            var client = await _context.Clients.FindAsync(clientId);
            if (client == null) return Unauthorized();

            var urls = new List<string>();
            foreach (var photo in photos)
            {
                var saved = await _media.SaveFormFileAsync(photo, MediaService.BuildPublicBaseUrl(Request));
                if (saved != null) urls.Add(saved.PublicUrl);
            }

            _context.Reviews.Add(new Review
            {
                ProductId = productId,
                ClientId = clientId,
                AuthorName = (client.Name ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "Покупець",
                Rating = rating,
                Text = text,
                Photos = urls
            });
            await _context.SaveChangesAsync();
            return Ok(new { success = true });
        }

        [Authorize(Roles = "Admin,Staff,Manager")]
        [HttpGet("pending")]
        public async Task<IActionResult> Pending() => Ok(await (
            from r in _context.Reviews
            where !r.IsApproved
            join p in _context.Products on r.ProductId equals p.Id
            orderby r.CreatedAt
            select new { r.Id, r.ProductId, ProductName = p.Name, r.AuthorName, r.Rating, r.Text, r.Photos, r.CreatedAt }
        ).Take(200).ToListAsync());

        [Authorize(Roles = "Admin,Staff,Manager")]
        [HttpPut("{id:int}/approve")]
        public async Task<IActionResult> Approve(int id)
        {
            var updated = await _context.Reviews.Where(r => r.Id == id).ExecuteUpdateAsync(s => s.SetProperty(r => r.IsApproved, true));
            return updated == 0 ? NotFound() : Ok();
        }

        [Authorize(Roles = "Admin,Staff,Manager")]
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var review = await _context.Reviews.FindAsync(id);
            if (review == null) return NotFound();
            _context.Reviews.Remove(review);
            await _context.SaveChangesAsync();

            var folder = Path.Combine(_env.ContentRootPath, "wwwroot", "uploads", "products");
            foreach (var url in review.Photos)
            {
                var file = Path.Combine(folder, Path.GetFileName(new Uri(url).LocalPath));
                if (System.IO.File.Exists(file)) System.IO.File.Delete(file);
            }
            return Ok();
        }

        // Тип проверяем по содержимому: заголовку от браузера доверять нельзя
        private static async Task<bool> IsImage(IFormFile file)
        {
            var head = new byte[12];
            await using var stream = file.OpenReadStream();
            if (await stream.ReadAtLeastAsync(head, head.Length, throwOnEndOfStream: false) < head.Length) return false;
            bool jpg = head[0] == 0xFF && head[1] == 0xD8 && head[2] == 0xFF;
            bool png = head[0] == 0x89 && head[1] == 0x50 && head[2] == 0x4E && head[3] == 0x47;
            bool webp = head[0] == 'R' && head[1] == 'I' && head[2] == 'F' && head[3] == 'F' && head[8] == 'W' && head[9] == 'E' && head[10] == 'B' && head[11] == 'P';
            return jpg || png || webp;
        }
    }
}
