namespace lynchism.DTO
{
    public class SaleDTO
    {
        public DateTime Date { get; set; }
        public decimal Sum { get; set; }
    }

    public class TopProductDTO
    {
        public int ProductId { get; set; }
        public string Name { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public decimal Sum { get; set; }
    }

    public class SalesStatsDTO
    {
        public List<SaleDTO> Orders { get; set; } = new();
        public List<TopProductDTO> Top { get; set; } = new();
    }
}
