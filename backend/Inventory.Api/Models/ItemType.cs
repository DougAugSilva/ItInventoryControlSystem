namespace Inventory.Api.Models;

public class ItemType
{
    public int Id { get; set; }
    public required string Name { get; set; }

    // Below this many Available items, the Dashboard shows a low-stock alert for this type.
    // Null means no alert is configured.
    public int? MinimumQuantity { get; set; }

    public ICollection<Item> Items { get; set; } = [];
}
