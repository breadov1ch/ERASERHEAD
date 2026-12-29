using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace lynchism.Controllers
{
    /// <summary>Адрес для пингов: не даёт уснуть серверу и базе.</summary>
    [ApiController]
    [Route("[controller]")]
    public class HealthController : ControllerBase
    {
        private readonly MyDbContext _context;
        private readonly ILogger<HealthController> _logger;

        public HealthController(MyDbContext context, ILogger<HealthController> logger)
        {
            _context = context;
            _logger = logger;
        }

        [HttpGet]
        [HttpHead]
        public async Task<IActionResult> Get()
        {
            try
            {
                // Настоящий запрос к таблице: соединения без запроса базе может не хватить, чтобы считаться активной
                await _context.Products.AsNoTracking().AnyAsync();
                return Ok("OK");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Health check: database is unavailable");
                return StatusCode(StatusCodes.Status503ServiceUnavailable, "DB unavailable");
            }
        }
    }
}
