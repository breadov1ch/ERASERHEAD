using System.Collections.Generic;
using System.Threading.Tasks;
using lynchism.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace lynchism.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = "Admin,Staff,Manager")]
    public class MediaController : ControllerBase
    {
        private readonly MediaService _mediaService;

        public MediaController(MediaService mediaService)
        {
            _mediaService = mediaService;
        }

        [HttpPost("upload")]
        [RequestSizeLimit(30_000_000)]
        public async Task<IActionResult> UploadImages([FromForm] List<IFormFile> files)
        {
            if (files == null || files.Count == 0)
            {
                return BadRequest(new { success = false, message = "Файлы не выбраны" });
            }

            string baseUrl = MediaService.BuildPublicBaseUrl(Request);
            var uploadedUrls = new List<string>();

            foreach (var file in files)
            {
                var saved = await _mediaService.SaveFormFileAsync(file, baseUrl);
                if (saved != null)
                {
                    uploadedUrls.Add(saved.PublicUrl);
                }
            }

            if (uploadedUrls.Count == 0)
            {
                return BadRequest(new { success = false, message = "Не удалось сохранить изображения (поддерживаются JPG, PNG, WEBP, GIF)" });
            }

            return Ok(new { success = true, urls = uploadedUrls, url = uploadedUrls[0] });
        }
    }
}
