namespace Inventory.Api.Models;

// A recorded equipment purchase: invoice number, supplier, and the products bought.
public class Purchase
{
    public int Id { get; set; }

    public required string InvoiceNumber { get; set; }
    public string? Supplier { get; set; }
    public DateTime PurchaseDate { get; set; }

    // Uploaded invoice document (PDF/XML/JPG/PNG), if provided at registration time.
    public string? InvoiceFileUrl { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Nullable: SetNull if the user who registered this purchase is later deleted (see
    // Item.CreatedByUserId).
    public int? CreatedByUserId { get; set; }
    public User? CreatedByUser { get; set; }

    // Snapshot of CreatedByUser.FullName taken when the purchase was registered (see Item.CreatedByName).
    public string? CreatedByName { get; set; }

    public ICollection<PurchaseItem> Items { get; set; } = [];
}
