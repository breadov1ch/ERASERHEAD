using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace lynchism.Services
{
    public class SavedMediaResult
    {
        public string OriginalUrl { get; set; } = string.Empty;
        public string PublicUrl { get; set; } = string.Empty;
        public string FileName { get; set; } = string.Empty;
    }

    public class MediaService
    {
        private readonly string _uploadsFolder;

        public MediaService(IWebHostEnvironment env)
        {
            var webRoot = !string.IsNullOrWhiteSpace(env.WebRootPath)
                ? env.WebRootPath
                : Path.Combine(env.ContentRootPath, "wwwroot");

            _uploadsFolder = Path.Combine(webRoot, "uploads", "products");
            Directory.CreateDirectory(_uploadsFolder);
        }

        public static string BuildPublicBaseUrl(HttpRequest request)
        {
            string? forwardedProto = request.Headers["X-Forwarded-Proto"].FirstOrDefault();
            string host = request.Host.Value ?? "localhost";
            bool isLocal = host.StartsWith("localhost", StringComparison.OrdinalIgnoreCase)
                        || host.StartsWith("127.0.0.1", StringComparison.OrdinalIgnoreCase);

            string scheme = !string.IsNullOrWhiteSpace(forwardedProto)
                ? forwardedProto.Split(',')[0].Trim()
                : (isLocal ? request.Scheme : "https");

            return $"{scheme}://{host}";
        }

        public async Task<SavedMediaResult?> SaveFormFileAsync(IFormFile file, string baseUrl)
        {
            if (file == null || file.Length == 0 || file.Length > 15 * 1024 * 1024)
                return null;

            using var ms = new MemoryStream();
            await file.CopyToAsync(ms);
            byte[] bytes = ms.ToArray();

            string ext = DetectImageExtension(bytes, file.ContentType, file.FileName);
            if (string.IsNullOrEmpty(ext)) return null;

            string fileName = $"{Guid.NewGuid():N}{ext}";
            string fullPath = Path.Combine(_uploadsFolder, fileName);
            await File.WriteAllBytesAsync(fullPath, bytes);

            return new SavedMediaResult
            {
                OriginalUrl = file.FileName,
                FileName = fileName,
                PublicUrl = $"{baseUrl.TrimEnd('/')}/uploads/products/{fileName}"
            };
        }

        private static string DetectImageExtension(byte[] bytes, string? contentType, string? urlOrFileName)
        {
            // Magic byte inspection for reliability
            if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
                return ".jpg";
            if (bytes.Length >= 8 && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47)
                return ".png";
            if (bytes.Length >= 12 && bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46
                && bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50)
                return ".webp";
            if (bytes.Length >= 6 && bytes[0] == 0x47 && bytes[1] == 0x49 && bytes[2] == 0x46)
                return ".gif";

            string ct = (contentType ?? "").ToLowerInvariant();
            if (ct.Contains("jpeg") || ct.Contains("jpg")) return ".jpg";
            if (ct.Contains("png")) return ".png";
            if (ct.Contains("webp")) return ".webp";
            if (ct.Contains("gif")) return ".gif";
            if (ct.Contains("avif")) return ".avif";

            string path = (urlOrFileName ?? "").Split('?')[0].ToLowerInvariant();
            if (path.EndsWith(".jpg") || path.EndsWith(".jpeg")) return ".jpg";
            if (path.EndsWith(".png")) return ".png";
            if (path.EndsWith(".webp")) return ".webp";
            if (path.EndsWith(".gif")) return ".gif";

            return string.Empty;
        }
    }
}
