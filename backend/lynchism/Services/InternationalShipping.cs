namespace lynchism.Services
{
    /// <summary>
    /// Доставка за кордон. Тарифи — тут і тільки тут: сайт отримує їх з GET /Delivery/international,
    /// а вартість замовлення сервер рахує сам і не довіряє тому, що прислав браузер.
    ///
    /// Тарифи орієнтовні (посилка до 1 кг, грудень 2026) — звіряйте з калькуляторами
    /// Nova Post та Укрпошти перед зміною цін і раз на кілька місяців.
    /// </summary>
    public static class InternationalShipping
    {
        public const string Domestic = "Ukraine";

        private const string NovaPost = "Nova Poshta";
        private const string Ukrposhta = "Ukrposhta";

        public record Option(string Carrier, decimal CostUah, int? FromDays);
        public record Destination(string Code, string Country, Option[] Options);

        public static readonly Destination[] Destinations =
        {
            new("PL", "Poland",        new[] { new Option(NovaPost, 470m, 3), new Option(Ukrposhta, 800m, null) }),
            new("MD", "Moldova",       new[] { new Option(NovaPost, 470m, 3) }),
            new("DE", "Germany",       new[] { new Option(NovaPost, 800m, 3), new Option(Ukrposhta, 800m, null) }),
            new("CZ", "Czechia",       new[] { new Option(NovaPost, 800m, 3) }),
            new("SK", "Slovakia",      new[] { new Option(NovaPost, 800m, 3) }),
            new("RO", "Romania",       new[] { new Option(NovaPost, 800m, 3) }),
            new("FR", "France",        new[] { new Option(Ukrposhta, 950m, null) }),
            // США: у тарифі Nova Post сезонна надбавка 50 грн (діє до 28.02.2027)
            new("US", "United States", new[] { new Option(NovaPost, 1040m, 7), new Option(Ukrposhta, 800m, null) }),
            new("CA", "Canada",        new[] { new Option(Ukrposhta, 800m, null) }),
        };

        public static bool IsDomestic(string? country) =>
            string.IsNullOrWhiteSpace(country) ||
            string.Equals(country.Trim(), Domestic, StringComparison.OrdinalIgnoreCase);

        public static (Destination Destination, Option Option)? Find(string? country, string? carrier)
        {
            var destination = Destinations.FirstOrDefault(d =>
                string.Equals(d.Country, country?.Trim(), StringComparison.OrdinalIgnoreCase));
            var option = destination?.Options.FirstOrDefault(o =>
                string.Equals(o.Carrier, carrier?.Trim(), StringComparison.OrdinalIgnoreCase));
            return destination != null && option != null ? (destination, option) : null;
        }
    }
}
