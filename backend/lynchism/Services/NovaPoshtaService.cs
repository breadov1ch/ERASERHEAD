using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.EntityFrameworkCore;
using lynchism.Models;

namespace lynchism.Services
{
    public class TrackingStageDto
    {
        public int Step { get; set; } // 1: Created, 2: InTransit, 3: Arrived, 4: Received
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string Date { get; set; } = string.Empty;
        public bool IsCompleted { get; set; }
        public bool IsCurrent { get; set; }
    }

    public class TrackingResultDto
    {
        public bool Success { get; set; } = true;
        public string TrackingNumber { get; set; } = string.Empty;
        public int CurrentStep { get; set; } = 1;
        public string StatusName { get; set; } = string.Empty;
        public string StatusCode { get; set; } = string.Empty;
        public string CitySender { get; set; } = string.Empty;
        public string CityRecipient { get; set; } = string.Empty;
        public string WarehouseRecipient { get; set; } = string.Empty;
        public string ScheduledDeliveryDate { get; set; } = string.Empty;
        public string? ActualDeliveryDate { get; set; }
        public decimal WeightKg { get; set; } = 0.1m;
        public decimal WeightGrams => WeightKg * 1000m;
        public decimal DeclaredCost { get; set; }
        public decimal DeliveryCost { get; set; }
        public decimal RedeliverySum { get; set; }
        public string RecipientPhone { get; set; } = string.Empty;
        public string RecipientName { get; set; } = string.Empty;
        public bool IsSimulated { get; set; } = false;
        public List<TrackingStageDto> Stages { get; set; } = new();
        public string? ErrorMessage { get; set; }
    }

    public class CreateWaybillRequestDto
    {
        public int OrderId { get; set; }
        public string? RecipientPhone { get; set; }
        public string? RecipientFirstName { get; set; }
        public string? RecipientLastName { get; set; }
        public string? RecipientCity { get; set; }
        public string? RecipientAddressOrBranch { get; set; }
        public decimal? WeightGrams { get; set; }
        public decimal? DeclaredValue { get; set; }
        public decimal? RedeliveryMoney { get; set; }
        public string? Description { get; set; }
        public string? ApiKeyOverride { get; set; }
        public bool ForceRecreate { get; set; } = false;
    }

    public class CreateWaybillResultDto
    {
        public bool Success { get; set; }
        public string TrackingNumber { get; set; } = string.Empty;
        public int OrderId { get; set; }
        public decimal WeightKg { get; set; }
        public decimal WeightGrams => WeightKg * 1000m;
        public decimal RedeliverySum { get; set; }
        public string RecipientPhone { get; set; } = string.Empty;
        public string EstimatedDeliveryDate { get; set; } = string.Empty;
        public decimal DeliveryCost { get; set; }
        public string Status { get; set; } = string.Empty;
        public bool IsTestMode { get; set; }
        public string Message { get; set; } = string.Empty;
    }

    public class NovaPoshtaService
    {
        // Отправитель, города и отделения почти не меняются — не спрашиваем их у Новой Почты каждый раз
        private static readonly TimeSpan CacheTtl = TimeSpan.FromHours(6);
        private static readonly ConcurrentDictionary<string, (object Value, DateTime Expires)> Cache = new();

        private static async Task<T?> CachedAsync<T>(string key, Func<Task<T?>> load)
        {
            if (Cache.TryGetValue(key, out var hit) && hit.Expires > DateTime.UtcNow) return (T)hit.Value;
            var value = await load();
            // Неудачные ответы не запоминаем, чтобы следующая попытка повторила запрос
            if (value != null) Cache[key] = (value, DateTime.UtcNow.Add(CacheTtl));
            return value;
        }

        private readonly HttpClient _httpClient;
        private readonly IConfiguration _configuration;
        private readonly MyDbContext _context;

        public NovaPoshtaService(HttpClient httpClient, IConfiguration configuration, MyDbContext context)
        {
            _httpClient = httpClient;
            _httpClient.Timeout = TimeSpan.FromSeconds(20);
            _configuration = configuration;
            _context = context;
        }

        public string ApiKey
        {
            get => _configuration["NovaPoshta:ApiKey"] ?? string.Empty;
            set => _configuration["NovaPoshta:ApiKey"] = value;
        }

        public string SenderPhone => _configuration["NovaPoshta:SenderPhone"] ?? "380669368037";
        public string SenderCity => _configuration["NovaPoshta:SenderCity"] ?? "Дніпро";
        public string SenderAddress => _configuration["NovaPoshta:SenderAddress"] ?? "Відділення №1: вул. Курчатова, 10";

        /// <summary>
        /// Создание реальной накладной (ТТН) в базе Новой Почты через официальный API 2.0.
        /// После создания накладная немедленно появляется в мобильном приложении "Нова пошта"
        /// отправителя и получателя (по указанному номеру телефона).
        /// </summary>
        public async Task<CreateWaybillResultDto> CreateWaybillAsync(CreateWaybillRequestDto request)
        {
            var order = await _context.Orders
                .Include(o => o.Products)
                    .ThenInclude(p => p.Product)
                .FirstOrDefaultAsync(o => o.Id == request.OrderId);

            if (order == null)
            {
                return new CreateWaybillResultDto
                {
                    Success = false,
                    Message = $"Замовлення #{request.OrderId} не знайдено."
                };
            }

            // Внутрішня накладна Нової Пошти не годиться для міжнародних відправлень
            if (!InternationalShipping.IsDomestic(order.Country))
            {
                return new CreateWaybillResultDto
                {
                    Success = false,
                    Message = $"Замовлення #{order.Id} їде за кордон ({order.Country}): оформіть відправлення вручну та внесіть трек-номер."
                };
            }

            // 1 замовлення = 1 ТТН: якщо ТТН вже створено і не запитано примусове перестворення, повертаємо її відразу
            if (!request.ForceRecreate && !string.IsNullOrWhiteSpace(order.TrackingNumber))
            {
                return new CreateWaybillResultDto
                {
                    Success = true,
                    TrackingNumber = order.TrackingNumber,
                    OrderId = order.Id,
                    WeightKg = Math.Max(0.1m, Math.Round((order.TotalWeight > 0 ? order.TotalWeight : 100m) / 1000m, 2)),
                    RedeliverySum = request.RedeliveryMoney ?? 0m,
                    RecipientPhone = order.Phone ?? string.Empty,
                    EstimatedDeliveryDate = order.DateOfIssuance.AddDays(2).ToString("dd.MM.yyyy"),
                    DeliveryCost = 80m,
                    Status = "ТТН закріплено за замовленням",
                    IsTestMode = false,
                    Message = $"Для замовлення #{order.Id} вже сформовано ТТН {order.TrackingNumber}."
                };
            }

            decimal weightGrams = request.WeightGrams.HasValue && request.WeightGrams.Value > 0
                ? request.WeightGrams.Value
                : (order.TotalWeight > 0 ? order.TotalWeight : 100m);

            if (weightGrams <= 0) weightGrams = 100m;
            decimal weightKg = Math.Max(0.1m, Math.Round(weightGrams / 1000m, 2));

            string phone = !string.IsNullOrWhiteSpace(request.RecipientPhone)
                ? NormalizePhone(request.RecipientPhone)
                : (!string.IsNullOrWhiteSpace(order.Phone) ? NormalizePhone(order.Phone) : "380669368037");

            string activeApiKey = !string.IsNullOrWhiteSpace(request.ApiKeyOverride) 
                ? request.ApiKeyOverride.Trim() 
                : ApiKey.Trim();

            // Якщо API-ключ відсутній у конфігурації — повертаємо чесну помилку
            if (string.IsNullOrWhiteSpace(activeApiKey))
            {
                return new CreateWaybillResultDto
                {
                    Success = false,
                    Message = "API-ключ Нової Пошти не налаштовано в конфігурації сервера (appsettings.json)."
                };
            }

            string firstName = !string.IsNullOrWhiteSpace(request.RecipientFirstName) 
                ? request.RecipientFirstName 
                : (!string.IsNullOrWhiteSpace(order.FirstName) ? order.FirstName : "Клієнт");

            string lastName = !string.IsNullOrWhiteSpace(request.RecipientLastName) 
                ? request.RecipientLastName 
                : (!string.IsNullOrWhiteSpace(order.LastName) ? order.LastName : "ERASERHEAD");

            string recipientCityName = !string.IsNullOrWhiteSpace(request.RecipientCity) 
                ? request.RecipientCity 
                : (!string.IsNullOrWhiteSpace(order.DeliveryCity) ? order.DeliveryCity : "Дніпро");

            string recipientBranchStr = !string.IsNullOrWhiteSpace(request.RecipientAddressOrBranch)
                ? request.RecipientAddressOrBranch
                : (!string.IsNullOrWhiteSpace(order.DeliveryBranch) ? order.DeliveryBranch : (order.StreetAddress ?? "Відділення №1"));

            decimal declaredSum = request.DeclaredValue ?? Math.Max(100m, order.Sum);
            string description = !string.IsNullOrWhiteSpace(request.Description)
                ? request.Description
                : $"Одяг ERASERHEAD (Замовлення #{order.Id})";

            try
            {
                // Отправитель, адрес получателя и сам получатель не зависят друг от друга —
                // запрашиваем их одновременно
                var senderTask = GetSenderInfoAsync(activeApiKey);
                var senderPlaceTask = ResolveSenderPlaceAsync(activeApiKey);
                var recipientCityTask = ResolveCityRefAsync(activeApiKey, recipientCityName);
                var recipientTask = CreateOrGetRecipientAsync(activeApiKey, phone, firstName, lastName);

                // Отделение получателя ищется внутри его города, поэтому ждёт только город
                var recipientCityFound = await recipientCityTask;
                var recipientWarehouseTask = recipientCityFound == null
                    ? Task.FromResult<string?>(null)
                    : ResolveWarehouseRefAsync(activeApiKey, recipientCityFound, recipientBranchStr);

                await Task.WhenAll(senderTask, senderPlaceTask, recipientTask, recipientWarehouseTask);

                var senderInfo = senderTask.Result;
                if (senderInfo == null)
                {
                    return new CreateWaybillResultDto
                    {
                        Success = false,
                        Message = "Невірний API-ключ Нової Пошти або не вдалося завантажити профіль відправника. Перевірте ключ у my.novaposhta.ua."
                    };
                }

                var (senderCityRef, senderWarehouseRef) = senderPlaceTask.Result;
                string recipientCityRef = recipientCityFound ?? senderCityRef;
                string recipientWarehouseRef = recipientWarehouseTask.Result ?? senderWarehouseRef;

                var recipientInfo = recipientTask.Result;
                if (recipientInfo == null)
                {
                    return new CreateWaybillResultDto
                    {
                        Success = false,
                        Message = $"Не вдалося зареєструвати одержувача з номером {phone} у Новій Пошті."
                    };
                }

                var sender = senderInfo.Value;
                var recipient = recipientInfo.Value;

                var methodProps = new Dictionary<string, object>
                {
                    { "PayerType", "Recipient" },
                    { "PaymentMethod", "Cash" },
                    { "DateTime", DateTime.Now.ToString("dd.MM.yyyy") },
                    { "CargoType", "Parcel" },
                    { "Weight", weightKg.ToString("0.0", CultureInfo.InvariantCulture) },
                    { "ServiceType", "WarehouseWarehouse" },
                    { "SeatsAmount", "1" },
                    { "Description", description },
                    { "Cost", declaredSum.ToString("0", CultureInfo.InvariantCulture) },
                    { "CitySender", senderCityRef },
                    { "Sender", sender.SenderRef },
                    { "SenderAddress", senderWarehouseRef },
                    { "ContactSender", sender.ContactSenderRef },
                    { "SendersPhone", sender.SenderPhone },
                    { "CityRecipient", recipientCityRef },
                    { "Recipient", recipient.RecipientRef },
                    { "RecipientAddress", recipientWarehouseRef },
                    { "ContactRecipient", recipient.ContactRecipientRef },
                    { "RecipientsPhone", phone }
                };

                // Доплата при отриманні (післяплата / залишок 50% вартості замовлення)
                if (request.RedeliveryMoney.HasValue && request.RedeliveryMoney.Value > 0)
                {
                    string redeliveryStr = request.RedeliveryMoney.Value.ToString("0", CultureInfo.InvariantCulture);
                    methodProps["BackwardDeliveryData"] = new[]
                    {
                        new Dictionary<string, object>
                        {
                            { "PayerType", "Recipient" },
                            { "CargoType", "Money" },
                            { "RedeliveryString", redeliveryStr }
                        }
                    };
                }

                // 5. Создаем электронную накладную InternetDocument.save в Nova Poshta API
                var npRequest = new
                {
                    apiKey = activeApiKey,
                    modelName = "InternetDocument",
                    calledMethod = "save",
                    methodProperties = methodProps
                };

                var content = new StringContent(JsonSerializer.Serialize(npRequest), Encoding.UTF8, "application/json");
                var response = await _httpClient.PostAsync("https://api.novaposhta.ua/v2.0/json/", content);

                if (response.IsSuccessStatusCode)
                {
                    var jsonStr = await response.Content.ReadAsStringAsync();
                    using var doc = JsonDocument.Parse(jsonStr);
                    var root = doc.RootElement;
                    bool success = root.TryGetProperty("success", out var sProp) && sProp.GetBoolean();

                    if (success && root.TryGetProperty("data", out var dataArr) && dataArr.GetArrayLength() > 0)
                    {
                        var first = dataArr[0];
                        string ttn = first.TryGetProperty("IntDocNumber", out var ttnProp) ? ttnProp.GetString() ?? "" : "";
                        string estDate = first.TryGetProperty("EstimatedDeliveryDate", out var edProp) ? edProp.GetString() ?? "" : "";
                        decimal cost = first.TryGetProperty("CostOnSite", out var csProp) ? csProp.GetDecimal() : 80m;

                        if (!string.IsNullOrEmpty(ttn))
                        {
                            order.TrackingNumber = ttn;
                            order.TotalWeight = weightGrams;
                            if (order.Status != "Draft" && order.Status != "Pending" && order.Status != "Awaiting_Payment")
                            {
                                order.Status = "Shipped";
                            }
                            await _context.SaveChangesAsync();

                            return new CreateWaybillResultDto
                            {
                                Success = true,
                                TrackingNumber = ttn,
                                OrderId = order.Id,
                                WeightKg = weightKg,
                                RedeliverySum = request.RedeliveryMoney ?? 0m,
                                RecipientPhone = phone,
                                EstimatedDeliveryDate = estDate,
                                DeliveryCost = cost,
                                Status = "Створено в реальній системі Нова Пошта",
                                IsTestMode = false,
                                Message = $"ТТН {ttn} успішно зареєстровано в базі Нової Пошти! Посилка вже відображається у вашому додатку Нова Пошта."
                            };
                        }
                    }

                    // Если Новая Почта вернула ошибки валидации
                    if (root.TryGetProperty("errors", out var errorsArr) && errorsArr.GetArrayLength() > 0)
                    {
                        var errorsList = new List<string>();
                        foreach (var err in errorsArr.EnumerateArray())
                        {
                            errorsList.Add(err.GetString() ?? "");
                        }
                        return new CreateWaybillResultDto
                        {
                            Success = false,
                            Message = $"Помилка Нової Пошти: {string.Join("; ", errorsList)}"
                        };
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NP Exception]: {ex.Message}");
                return new CreateWaybillResultDto
                {
                    Success = false,
                    Message = $"Виникла помилка зв'язку з API Нової Пошти: {ex.Message}"
                };
            }

            return new CreateWaybillResultDto
            {
                Success = false,
                Message = "Не вдалося отримати номер ТТН від сервера Нової Пошти. Перевірте параметри накладної."
            };
        }

        /// <summary>
        /// Получение отправителя (Sender) и контактного лица по API-ключу
        /// </summary>
        private Task<(string SenderRef, string ContactSenderRef, string SenderPhone)?> GetSenderInfoAsync(string apiKey) =>
            CachedAsync($"sender|{apiKey}", () => LoadSenderInfoAsync(apiKey));

        private async Task<(string CityRef, string WarehouseRef)> ResolveSenderPlaceAsync(string apiKey)
        {
            string cityRef = await ResolveCityRefAsync(apiKey, SenderCity) ?? "db5c88f0-391c-11dd-90d9-001a92567626";
            string warehouseRef = await ResolveWarehouseRefAsync(apiKey, cityRef, SenderAddress)
                ?? "1ec09d88-e1c2-11e3-8c4a-0050568002cf";
            return (cityRef, warehouseRef);
        }

        private async Task<(string SenderRef, string ContactSenderRef, string SenderPhone)?> LoadSenderInfoAsync(string apiKey)
        {
            try
            {
                var req = new
                {
                    apiKey = apiKey,
                    modelName = "Counterparty",
                    calledMethod = "getCounterparties",
                    methodProperties = new { CounterpartyProperty = "Sender" }
                };

                var content = new StringContent(JsonSerializer.Serialize(req), Encoding.UTF8, "application/json");
                var res = await _httpClient.PostAsync("https://api.novaposhta.ua/v2.0/json/", content);
                if (!res.IsSuccessStatusCode) return null;

                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
                var root = doc.RootElement;
                if (!root.TryGetProperty("success", out var sProp) || !sProp.GetBoolean()) return null;

                var data = root.GetProperty("data");
                if (data.GetArrayLength() == 0) return null;

                var firstSender = data[0];
                string senderRef = firstSender.GetProperty("Ref").GetString() ?? "";

                // Контактное лицо отправителя
                var contactReq = new
                {
                    apiKey = apiKey,
                    modelName = "Counterparty",
                    calledMethod = "getCounterpartyContactPersons",
                    methodProperties = new { Ref = senderRef }
                };
                var contactRes = await _httpClient.PostAsync("https://api.novaposhta.ua/v2.0/json/", new StringContent(JsonSerializer.Serialize(contactReq), Encoding.UTF8, "application/json"));
                if (!contactRes.IsSuccessStatusCode) return null;

                using var contactDoc = JsonDocument.Parse(await contactRes.Content.ReadAsStringAsync());
                var contactRoot = contactDoc.RootElement;
                var contactData = contactRoot.GetProperty("data");
                if (contactData.GetArrayLength() == 0) return null;

                var firstContact = contactData[0];
                string contactSenderRef = firstContact.GetProperty("Ref").GetString() ?? "";
                string phone = firstContact.TryGetProperty("Phones", out var pProp) ? pProp.GetString() ?? SenderPhone : SenderPhone;

                return (senderRef, contactSenderRef, NormalizePhone(phone));
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[GetSenderInfoAsync Error]: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Поиск CityRef по названию города
        /// </summary>
        private Task<string?> ResolveCityRefAsync(string apiKey, string cityName) =>
            CachedAsync($"city|{apiKey}|{cityName.Trim().ToLowerInvariant()}", () => LoadCityRefAsync(apiKey, cityName));

        private async Task<string?> LoadCityRefAsync(string apiKey, string cityName)
        {
            try
            {
                string cleanCity = cityName.Trim();
                var req = new
                {
                    apiKey = apiKey,
                    modelName = "Address",
                    calledMethod = "getCities",
                    methodProperties = new { FindByString = cleanCity }
                };

                var res = await _httpClient.PostAsync("https://api.novaposhta.ua/v2.0/json/", new StringContent(JsonSerializer.Serialize(req), Encoding.UTF8, "application/json"));
                if (!res.IsSuccessStatusCode) return null;

                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
                var root = doc.RootElement;
                if (root.TryGetProperty("data", out var data) && data.GetArrayLength() > 0)
                {
                    return data[0].GetProperty("Ref").GetString();
                }
            }
            catch {}
            return null;
        }

        /// <summary>
        /// Поиск WarehouseRef по городу и описанию/номеру отделения
        /// </summary>
        private Task<string?> ResolveWarehouseRefAsync(string apiKey, string cityRef, string branchDescription) =>
            CachedAsync($"warehouse|{apiKey}|{cityRef}|{branchDescription.Trim().ToLowerInvariant()}",
                () => LoadWarehouseRefAsync(apiKey, cityRef, branchDescription));

        private async Task<string?> LoadWarehouseRefAsync(string apiKey, string cityRef, string branchDescription)
        {
            try
            {
                // Ищем номер отделения (например: №159 -> 159)
                var match = Regex.Match(branchDescription, @"(?:№|номер|відділення|поштомат|вул\.?)\s*([0-9]+)", RegexOptions.IgnoreCase);
                string searchNum = match.Success ? match.Groups[1].Value : branchDescription.Trim();

                var req = new
                {
                    apiKey = apiKey,
                    modelName = "AddressGeneral",
                    calledMethod = "getWarehouses",
                    methodProperties = new Dictionary<string, object>
                    {
                        { "CityRef", cityRef },
                        { "FindByString", searchNum }
                    }
                };

                var res = await _httpClient.PostAsync("https://api.novaposhta.ua/v2.0/json/", new StringContent(JsonSerializer.Serialize(req), Encoding.UTF8, "application/json"));
                if (res.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
                    var root = doc.RootElement;
                    if (root.TryGetProperty("data", out var data) && data.GetArrayLength() > 0)
                    {
                        // Поиск по «5» находит и №15, и №50 — берём отделение с точным номером
                        foreach (var item in data.EnumerateArray())
                        {
                            if (item.TryGetProperty("Number", out var number) && number.GetString() == searchNum)
                            {
                                return item.GetProperty("Ref").GetString();
                            }
                        }
                        return data[0].GetProperty("Ref").GetString();
                    }
                }

                // Fallback: берем первое отделение города
                var reqAll = new
                {
                    apiKey = apiKey,
                    modelName = "AddressGeneral",
                    calledMethod = "getWarehouses",
                    methodProperties = new { CityRef = cityRef, Limit = "5" }
                };
                var resAll = await _httpClient.PostAsync("https://api.novaposhta.ua/v2.0/json/", new StringContent(JsonSerializer.Serialize(reqAll), Encoding.UTF8, "application/json"));
                if (resAll.IsSuccessStatusCode)
                {
                    using var docAll = JsonDocument.Parse(await resAll.Content.ReadAsStringAsync());
                    var rootAll = docAll.RootElement;
                    if (rootAll.TryGetProperty("data", out var dataAll) && dataAll.GetArrayLength() > 0)
                    {
                        return dataAll[0].GetProperty("Ref").GetString();
                    }
                }
            }
            catch {}
            return null;
        }

        /// <summary>
        /// Создание контрагента-получателя в Новой Почте
        /// </summary>
        private async Task<(string RecipientRef, string ContactRecipientRef)?> CreateOrGetRecipientAsync(string apiKey, string phone, string firstName, string lastName)
        {
            try
            {
                var req = new
                {
                    apiKey = apiKey,
                    modelName = "Counterparty",
                    calledMethod = "save",
                    methodProperties = new
                    {
                        FirstName = firstName,
                        MiddleName = "",
                        LastName = lastName,
                        Phone = phone,
                        Email = "",
                        CounterpartyType = "PrivatePerson",
                        CounterpartyProperty = "Recipient"
                    }
                };

                var res = await _httpClient.PostAsync("https://api.novaposhta.ua/v2.0/json/", new StringContent(JsonSerializer.Serialize(req), Encoding.UTF8, "application/json"));
                if (!res.IsSuccessStatusCode) return null;

                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
                var root = doc.RootElement;
                if (!root.TryGetProperty("success", out var sProp) || !sProp.GetBoolean()) return null;

                var data = root.GetProperty("data");
                if (data.GetArrayLength() == 0) return null;

                var first = data[0];
                string recipientRef = first.GetProperty("Ref").GetString() ?? "";
                string contactRecipientRef = "";

                if (first.TryGetProperty("ContactPerson", out var cpProp) && cpProp.TryGetProperty("data", out var cpData) && cpData.GetArrayLength() > 0)
                {
                    contactRecipientRef = cpData[0].GetProperty("Ref").GetString() ?? "";
                }

                return (recipientRef, contactRecipientRef);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[CreateOrGetRecipientAsync Error]: {ex.Message}");
                return null;
            }
        }

        /// <summary>
        /// Отслеживание посылки по номеру ТТН в Новой Почте
        /// </summary>
        public async Task<TrackingResultDto> TrackDocumentAsync(string trackingNumber, string? phone = null)
        {
            string cleanTtn = (trackingNumber ?? "").Trim().Replace(" ", "").Replace("-", "");
            if (string.IsNullOrWhiteSpace(cleanTtn))
            {
                return new TrackingResultDto
                {
                    Success = false,
                    ErrorMessage = "Номер ТТН не вказано"
                };
            }

            // Запрос статуса в официальный API TrackingDocument Новой Почты
            try
            {
                var npRequest = new
                {
                    apiKey = ApiKey,
                    modelName = "TrackingDocument",
                    calledMethod = "getStatusDocuments",
                    methodProperties = new
                    {
                        Documents = new[]
                        {
                            new { DocumentNumber = cleanTtn, Phone = phone ?? "" }
                        }
                    }
                };

                var content = new StringContent(JsonSerializer.Serialize(npRequest), Encoding.UTF8, "application/json");
                var response = await _httpClient.PostAsync("https://api.novaposhta.ua/v2.0/json/", content);

                if (response.IsSuccessStatusCode)
                {
                    var jsonStr = await response.Content.ReadAsStringAsync();
                    using var doc = JsonDocument.Parse(jsonStr);
                    var root = doc.RootElement;
                    bool success = root.TryGetProperty("success", out var sProp) && sProp.GetBoolean();

                    if (success && root.TryGetProperty("data", out var dataArr) && dataArr.GetArrayLength() > 0)
                    {
                        var item = dataArr[0];
                        string statusCode = item.TryGetProperty("StatusCode", out var sc) ? sc.GetString() ?? "" : "";
                        string status = item.TryGetProperty("Status", out var st) ? st.GetString() ?? "" : "";

                        // Проверяем, существует ли документ в базе Новой Почты
                        if (statusCode != "3" && !status.Contains("не знайдено", StringComparison.OrdinalIgnoreCase))
                        {
                            string citySender = item.TryGetProperty("CitySender", out var cs) ? cs.GetString() ?? "" : "";
                            string cityRecipient = item.TryGetProperty("CityRecipient", out var cr) ? cr.GetString() ?? "" : "";
                            string warehouse = item.TryGetProperty("WarehouseRecipient", out var wr) ? wr.GetString() ?? "" : "";
                            if (string.IsNullOrEmpty(warehouse) && item.TryGetProperty("RecipientAddress", out var ra)) warehouse = ra.GetString() ?? "";

                            string schedDate = item.TryGetProperty("ScheduledDeliveryDate", out var sd) ? sd.GetString() ?? "" : "";
                            string actualDate = item.TryGetProperty("ActualDeliveryDate", out var ad) ? ad.GetString() ?? "" : "";

                            decimal weight = 0.1m;
                            if (item.TryGetProperty("DocumentWeight", out var dw))
                            {
                                if (dw.ValueKind == JsonValueKind.Number) weight = dw.GetDecimal();
                                else if (dw.ValueKind == JsonValueKind.String && decimal.TryParse(dw.GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var parsedW)) weight = parsedW;
                            }
                            if (weight <= 0) weight = 0.1m;

                            decimal deliveryCost = 70m;
                            if (item.TryGetProperty("DocumentCost", out var dc))
                            {
                                if (dc.ValueKind == JsonValueKind.Number) deliveryCost = dc.GetDecimal();
                                else if (dc.ValueKind == JsonValueKind.String && decimal.TryParse(dc.GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var parsedC)) deliveryCost = parsedC;
                            }
                            else if (item.TryGetProperty("ExpressWaybillAmountToPay", out var ep))
                            {
                                if (ep.ValueKind == JsonValueKind.Number) deliveryCost = ep.GetDecimal();
                                else if (ep.ValueKind == JsonValueKind.String && decimal.TryParse(ep.GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var parsedC)) deliveryCost = parsedC;
                            }

                            decimal announcedPrice = 100m;
                            if (item.TryGetProperty("AnnouncedPrice", out var ap))
                            {
                                if (ap.ValueKind == JsonValueKind.Number) announcedPrice = ap.GetDecimal();
                                else if (ap.ValueKind == JsonValueKind.String && decimal.TryParse(ap.GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var parsedA)) announcedPrice = parsedA;
                            }

                            decimal redeliverySum = 0m;
                            if (item.TryGetProperty("RedeliverySum", out var rs))
                            {
                                if (rs.ValueKind == JsonValueKind.Number) redeliverySum = rs.GetDecimal();
                                else if (rs.ValueKind == JsonValueKind.String && decimal.TryParse(rs.GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var parsedRs)) redeliverySum = parsedRs;
                            }
                            else if (item.TryGetProperty("AfterpaymentOnGoodsCost", out var aoc))
                            {
                                if (aoc.ValueKind == JsonValueKind.Number) redeliverySum = aoc.GetDecimal();
                                else if (aoc.ValueKind == JsonValueKind.String && decimal.TryParse(aoc.GetString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var parsedAoc)) redeliverySum = parsedAoc;
                            }

                            string recPhone = item.TryGetProperty("PhoneRecipient", out var pr) ? pr.GetString() ?? "" : (phone ?? "");
                            string recName = item.TryGetProperty("RecipientFullName", out var rn) ? rn.GetString() ?? "" : "";

                            int step = MapStatusCodeToStep(statusCode);

                            return new TrackingResultDto
                            {
                                Success = true,
                                TrackingNumber = cleanTtn,
                                CurrentStep = step,
                                StatusCode = statusCode,
                                StatusName = !string.IsNullOrEmpty(status) ? status : GetStepName(step),
                                CitySender = !string.IsNullOrEmpty(citySender) ? citySender : "Дніпро",
                                CityRecipient = !string.IsNullOrEmpty(cityRecipient) ? cityRecipient : "Дніпро",
                                WarehouseRecipient = warehouse,
                                ScheduledDeliveryDate = schedDate,
                                ActualDeliveryDate = actualDate,
                                WeightKg = weight,
                                DeclaredCost = announcedPrice,
                                DeliveryCost = deliveryCost,
                                RedeliverySum = redeliverySum,
                                RecipientPhone = recPhone,
                                RecipientName = recName,
                                IsSimulated = false,
                                Stages = GenerateStages(step, schedDate, actualDate, citySender, cityRecipient, warehouse)
                            };
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NP Tracking API Error]: {ex.Message}");
            }

            // Якщо номер не знайдено в базі Нової Пошти:
            return new TrackingResultDto
            {
                Success = false,
                TrackingNumber = cleanTtn,
                ErrorMessage = $"Посилку за номером {cleanTtn} не знайдено в системі Нової Пошти. Будь ласка, перевірте правильність 14-значного номера експрес-накладної."
            };
        }

        private static int MapStatusCodeToStep(string statusCode)
        {
            return statusCode switch
            {
                "1" => 1,
                "4" or "41" => 2,
                "5" or "6" or "101" => 2,
                "7" or "8" => 3,
                "9" or "10" or "11" => 4,
                _ => 1
            };
        }

        private static string GetStepName(int step)
        {
            return step switch
            {
                1 => "Електронну накладну створено. Очікується передача від відправника",
                2 => "Посилка в дорозі. Прямує до сортувального центру / міста одержувача",
                3 => "Прибуло у відділення. Готово до видачі",
                4 => "Посилку успішно отримано",
                _ => "В обробці"
            };
        }

        private static List<TrackingStageDto> GenerateStages(int currentStep, string expectedDate, string? actualDate, string senderCity, string recipientCity, string warehouse)
        {
            var now = DateTime.UtcNow;
            return new List<TrackingStageDto>
            {
                new TrackingStageDto
                {
                    Step = 1,
                    Title = "Електронна накладна створена",
                    Description = $"Відправник ({senderCity}) зареєстрував посилку в системі Нової Пошти",
                    Date = now.ToString("dd.MM.yyyy HH:mm"),
                    IsCompleted = currentStep >= 1,
                    IsCurrent = currentStep == 1
                },
                new TrackingStageDto
                {
                    Step = 2,
                    Title = "Посилка в дорозі",
                    Description = $"Прямує за маршрутом {senderCity} → {recipientCity} (Транзитний хаб)",
                    Date = currentStep >= 2 ? now.ToString("dd.MM.yyyy HH:mm") : "Очікується",
                    IsCompleted = currentStep >= 2,
                    IsCurrent = currentStep == 2
                },
                new TrackingStageDto
                {
                    Step = 3,
                    Title = "Прибуло у пункт видачі",
                    Description = $"Очікує одержувача: {warehouse}, м. {recipientCity}",
                    Date = currentStep >= 3 ? now.ToString("dd.MM.yyyy HH:mm") : $"Орієнтовно {expectedDate}",
                    IsCompleted = currentStep >= 3,
                    IsCurrent = currentStep == 3
                },
                new TrackingStageDto
                {
                    Step = 4,
                    Title = "Посилку вручено",
                    Description = "Успішно видано одержувачу. Дякуємо за покупку в ERASERHEAD!",
                    Date = !string.IsNullOrEmpty(actualDate) ? actualDate : (currentStep >= 4 ? now.ToString("dd.MM.yyyy HH:mm") : "Очікується видача"),
                    IsCompleted = currentStep >= 4,
                    IsCurrent = currentStep == 4
                }
            };
        }

        private static string NormalizePhone(string raw)
        {
            if (string.IsNullOrWhiteSpace(raw)) return "380669368037";
            var digits = new string(raw.Where(char.IsDigit).ToArray());
            if (digits.Length == 10) return "38" + digits;
            if (digits.Length == 12) return digits;
            return "38" + digits.PadLeft(10, '0').Substring(0, 10);
        }
    }
}
