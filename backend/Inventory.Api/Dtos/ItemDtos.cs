using Inventory.Api.Models;
using Microsoft.AspNetCore.Http;

namespace Inventory.Api.Dtos;

public record LoanInfoDto(DateTime? ReturnDueDate, string Technician, string BorrowedBy);

public record ItemDto(
    int Id,
    string? AssetNumber,
    string? PhotoUrl,
    int ItemTypeId,
    string ItemTypeName,
    string ModelBrand,
    string? AdditionalInfo,
    AvailabilityStatus AvailabilityStatus,
    ItemCondition Condition,
    DateTime CreatedAt,
    string CreatedByName,
    LoanInfoDto? ActiveLoan);

public class ItemFormDto
{
    public string? AssetNumber { get; set; }
    public IFormFile? Photo { get; set; }
    public int ItemTypeId { get; set; }
    public required string ModelBrand { get; set; }
    public string? AdditionalInfo { get; set; }
    public AvailabilityStatus AvailabilityStatus { get; set; }
    public ItemCondition Condition { get; set; }

    // Bulk-create only (Create endpoint); Update always registers a single item and ignores this.
    public int Quantity { get; set; } = 1;

    // Only used when AvailabilityStatus == Loaned
    public DateTime? ReturnDueDate { get; set; }
    public string? Technician { get; set; }
    public string? BorrowedBy { get; set; }

    // Optional free-text note; when present, becomes an ItemHistoryEntry instead of being
    // stored on the Item itself.
    public string? Note { get; set; }
}

public record ItemAggregateDto(string GroupLabel, int Count);

public record ItemHistoryDto(
    DateTime ChangedAt,
    string ChangedByName,
    string? Note,
    AvailabilityStatus? PreviousStatus,
    AvailabilityStatus? NewStatus,
    ItemCondition? PreviousCondition,
    ItemCondition? NewCondition);
