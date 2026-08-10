namespace Inventory.Api.Models;

// One product line within a Purchase.
public class PurchaseItem
{
    public int Id { get; set; }

    public int PurchaseId { get; set; }
    public Purchase? Purchase { get; set; }

    // Optional link to the fixed item-type catalog, so purchases can later be cross-referenced
    // with stock levels; not required, since not every purchased product maps to a type.
    public int? ItemTypeId { get; set; }
    public ItemType? ItemType { get; set; }

    public required string Description { get; set; }
    public int Quantity { get; set; }
    public decimal? UnitPrice { get; set; }
}
