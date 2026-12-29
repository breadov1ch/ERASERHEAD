namespace lynchism.Models
{
    /// <summary>Просьба написать, когда распроданный размер снова появится.</summary>
    public class StockRequest
    {
        public int Id { get; set; }
        public int ProductId { get; set; }
        public string Size { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? NotifiedAt { get; set; }
        public int Attempts { get; set; }
    }

    /// <summary>Отзыв покупателя. Виден на сайте только после проверки админом.</summary>
    public class Review
    {
        public int Id { get; set; }
        public int ProductId { get; set; }
        public int ClientId { get; set; }
        public string AuthorName { get; set; } = string.Empty;
        public int Rating { get; set; }
        public string Text { get; set; } = string.Empty;
        public List<string> Photos { get; set; } = new();
        public bool IsApproved { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
