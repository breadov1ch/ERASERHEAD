using System;

namespace lynchism.Models
{
    public class PromoCode
    {
        public int Id { get; set; }
        public string Code { get; set; } = string.Empty;
        public decimal DiscountPercent { get; set; } = 0; // e.g. 15 for 15%
        public decimal DiscountAmount { get; set; } = 0;  // e.g. 200 for 200 UAH
        public decimal MinOrderSum { get; set; } = 0;
        public bool IsActive { get; set; } = true;
        public DateTime? ExpiryDate { get; set; }
        public int UsageCount { get; set; } = 0;
        public int? MaxUsages { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        /// <summary>Почему код нельзя применить к заказу на эту сумму; null, если можно.</summary>
        public string? GetRejectionReason(decimal subtotal)
        {
            if (!IsActive) return "Цей промокод наразі неактивний";
            if (ExpiryDate.HasValue && ExpiryDate.Value < DateTime.UtcNow) return "Термін дії цього промокоду минув";
            if (MaxUsages.HasValue && UsageCount >= MaxUsages.Value) return "Ліміт використання цього промокоду вичерпано";
            if (MinOrderSum > 0 && subtotal < MinOrderSum) return $"Мінімальна сума замовлення для цього промокоду: {MinOrderSum} ₴";
            return null;
        }

        public decimal CalculateDiscount(decimal subtotal)
        {
            if (DiscountPercent > 0) return Math.Round(subtotal * (DiscountPercent / 100m), 0);
            return Math.Max(0, Math.Min(subtotal, DiscountAmount));
        }
    }
}
