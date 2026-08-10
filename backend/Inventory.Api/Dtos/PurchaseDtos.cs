namespace Inventory.Api.Dtos;

public record PurchaseItemDto(int Id, int? ItemTypeId, string? ItemTypeName, string Description, int Quantity, decimal? UnitPrice);

public record PurchaseDto(
    int Id,
    string InvoiceNumber,
    string? Supplier,
    DateTime PurchaseDate,
    DateTime CreatedAt,
    string CreatedByName,
    IEnumerable<PurchaseItemDto> Items);

public record PurchaseItemRequest(int? ItemTypeId, string Description, int Quantity, decimal? UnitPrice);

public record CreatePurchaseRequest(
    string InvoiceNumber,
    string? Supplier,
    DateTime PurchaseDate,
    List<PurchaseItemRequest> Items);
