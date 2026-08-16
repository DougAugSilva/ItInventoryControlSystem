namespace Inventory.Api.Models;

public class Item
{
    public int Id { get; set; }

    // Nullable because some items don't have an asset tag yet.
    public string? AssetNumber { get; set; }

    public string? PhotoUrl { get; set; }

    public int ItemTypeId { get; set; }
    public ItemType? ItemType { get; set; }

    public required string ModelBrand { get; set; }
    public string? AdditionalInfo { get; set; }

    public AvailabilityStatus AvailabilityStatus { get; set; } = AvailabilityStatus.Available;
    public ItemCondition Condition { get; set; } = ItemCondition.New;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Nullable: if the user who registered this item is later deleted, this is set to null
    // (SetNull) instead of blocking the deletion or losing the item itself.
    public int? CreatedByUserId { get; set; }
    public User? CreatedByUser { get; set; }

    // Snapshot of CreatedByUser.FullName taken at registration time, so the name survives
    // even after that user is deleted and CreatedByUserId/CreatedByUser go null.
    public string? CreatedByName { get; set; }

    public DateTime? UpdatedAt { get; set; }

    public ICollection<Loan> Loans { get; set; } = [];
    public ICollection<ItemHistoryEntry> HistoryEntries { get; set; } = [];
}
