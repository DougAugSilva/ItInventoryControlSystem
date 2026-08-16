using Microsoft.AspNetCore.Http;

namespace Inventory.Api.Dtos;

public record PurchaseItemDto(int Id, int? ItemTypeId, string? ItemTypeName, string Description, int Quantity, decimal? UnitPrice);

public record PurchaseDto(
    int Id,
    string InvoiceNumber,
    string? Supplier,
    DateTime PurchaseDate,
    DateTime CreatedAt,
    string CreatedByName,
    string? InvoiceFileUrl,
    IEnumerable<PurchaseItemDto> Items);

public record PurchaseItemRequest(int? ItemTypeId, string Description, int Quantity, decimal? UnitPrice);

// [FromForm]-bound (the InvoiceFile upload rules out a plain JSON body); Items travels as a
// JSON-encoded string field and is deserialized manually in the controller.
public class CreatePurchaseFormDto
{
    public required string InvoiceNumber { get; set; }
    public string? Supplier { get; set; }
    public DateTime PurchaseDate { get; set; }
    public required string ItemsJson { get; set; }
    public IFormFile? InvoiceFile { get; set; }
}
