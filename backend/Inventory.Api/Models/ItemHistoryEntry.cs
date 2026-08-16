namespace Inventory.Api.Models;

// One row per relevant change made to an item (status/condition change and/or a free-text
// note) — lets the Register page show a chronological history for the item being edited.
public class ItemHistoryEntry
{
    public int Id { get; set; }

    public int ItemId { get; set; }
    public Item? Item { get; set; }

    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;

    // Nullable: SetNull if the user who made the change is later deleted (see Item.CreatedByUserId).
    public int? ChangedByUserId { get; set; }
    public User? ChangedByUser { get; set; }

    // Snapshot of ChangedByUser.FullName taken when the change was made (see Item.CreatedByName).
    public string? ChangedByName { get; set; }

    public string? Note { get; set; }

    public AvailabilityStatus? PreviousStatus { get; set; }
    public AvailabilityStatus? NewStatus { get; set; }

    public ItemCondition? PreviousCondition { get; set; }
    public ItemCondition? NewCondition { get; set; }
}
