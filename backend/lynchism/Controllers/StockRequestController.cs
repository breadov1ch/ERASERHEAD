using System.ComponentModel.DataAnnotations;
using lynchism.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace lynchism.Controllers
{
    public record StockRequestDto(int ProductId, string Size, string Email);

    [ApiController]
    [Route("[controller]")]
    public class StockRequestController : ControllerBase
    {
        // Чтобы чужой адрес нельзя было завалить подписками
        private const int MaxPendingPerEmail = 10;

        private readonly MyDbContext _context;

        public StockRequestController(MyDbContext context) => _context = context;

        [HttpPost]
        public async Task<IActionResult> Subscribe([FromBody] StockRequestDto dto)
        {
            var email = (dto.Email ?? "").Trim().ToLowerInvariant();
            var size = (dto.Size ?? "").Trim();
            if (email.Length > 200 || !new EmailAddressAttribute().IsValid(email))
                return BadRequest(new { message = "Invalid email" });

            var product = await _context.Products.Include(p => p.Sizes).FirstOrDefaultAsync(p => p.Id == dto.ProductId);
            var productSize = product?.Sizes.FirstOrDefault(s => s.Size == size);
            if (productSize == null) return NotFound(new { message = "Size not found" });
            if (product!.IsPreOrder || productSize.Quantity > 0)
                return BadRequest(new { message = "Size is available" });

            var pending = _context.StockRequests.Where(r => r.Email == email && r.NotifiedAt == null);
            if (await pending.AnyAsync(r => r.ProductId == dto.ProductId && r.Size == size))
                return Ok(new { success = true });
            if (await pending.CountAsync() >= MaxPendingPerEmail)
                return BadRequest(new { message = "Too many requests" });

            _context.StockRequests.Add(new StockRequest { ProductId = dto.ProductId, Size = size, Email = email });
            await _context.SaveChangesAsync();
            return Ok(new { success = true });
        }

        [Authorize(Roles = "Admin,Staff,Manager")]
        [HttpGet]
        public async Task<IActionResult> Pending() => Ok(await (
            from r in _context.StockRequests
            where r.NotifiedAt == null
            join p in _context.Products on r.ProductId equals p.Id
            orderby r.CreatedAt descending
            select new { r.Id, r.ProductId, ProductName = p.Name, r.Size, r.Email, r.CreatedAt }
        ).Take(500).ToListAsync());
    }
}
