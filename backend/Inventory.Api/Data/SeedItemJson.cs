using System.Text.Json.Serialization;

namespace Inventory.Api.Data;

// Mirrors the format of the versioned seed file (data/json/intens_list.json) — sample test
// items imported on first run in Development. Field names match this class's property names.
public class SeedItemJson
{
    [JsonPropertyName("assetNumber")]
    public string? AssetNumber { get; set; }

    [JsonPropertyName("photo")]
    public required string Photo { get; set; }

    [JsonPropertyName("itemType")]
    public required string ItemType { get; set; }

    [JsonPropertyName("modelBrand")]
    public required string ModelBrand { get; set; }

    [JsonPropertyName("additionalInfo")]
    public string? AdditionalInfo { get; set; }

    [JsonPropertyName("availability")]
    public required string Availability { get; set; }

    [JsonPropertyName("condition")]
    public required string Condition { get; set; }
}
