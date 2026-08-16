namespace Inventory.Api.Models;

// Represents an "outbound" record: an item on loan, who took it, who it's for, and when it's due back.
public class Loan
{
    public int Id { get; set; }

    public int ItemId { get; set; }
    public Item? Item { get; set; }

    public DateTime CheckoutDate { get; set; } = DateTime.UtcNow;
    public DateTime? ReturnDueDate { get; set; }
    public required string Technician { get; set; }
    public required string BorrowedBy { get; set; }

    public DateTime? ReturnedAt { get; set; }

    // Nullable: SetNull if the registering user is later deleted (see Item.CreatedByUserId).
    public int? RegisteredByUserId { get; set; }
    public User? RegisteredByUser { get; set; }

    // Snapshot of RegisteredByUser.FullName taken when the loan was registered (see Item.CreatedByName).
    public string? RegisteredByName { get; set; }
}
