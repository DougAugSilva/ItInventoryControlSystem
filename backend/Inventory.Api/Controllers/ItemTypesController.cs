using Inventory.Api.Data;
using Inventory.Api.Dtos;
using Inventory.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Controllers;

[ApiController]
[Route("api/item-types")]
[Authorize]
public class ItemTypesController(InventoryDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<ItemTypeDto>>> List()
    {
        var types = await db.ItemTypes
            .OrderBy(t => t.Name)
            .Select(t => new ItemTypeDto(t.Id, t.Name, t.MinimumQuantity))
            .ToListAsync();

        return Ok(types);
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ItemTypeDto>> Create(CreateItemTypeRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest(new { message = "Name is required." });
        }

        var newName = request.Name.Trim();
        if (await db.ItemTypes.AnyAsync(t => t.Name == newName))
        {
            return BadRequest(new { message = "A type with that name already exists." });
        }

        var type = new ItemType { Name = newName };
        db.ItemTypes.Add(type);

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return BadRequest(new { message = "A type with that name already exists." });
        }

        return Ok(new ItemTypeDto(type.Id, type.Name, type.MinimumQuantity));
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ItemTypeDto>> Update(int id, UpdateItemTypeRequest request)
    {
        var type = await db.ItemTypes.FindAsync(id);
        if (type is null)
        {
            return NotFound();
        }

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest(new { message = "Name is required." });
        }

        if (request.MinimumQuantity is < 0)
        {
            return BadRequest(new { message = "Minimum quantity cannot be negative." });
        }

        var newName = request.Name.Trim();
        if (await db.ItemTypes.AnyAsync(t => t.Id != id && t.Name == newName))
        {
            return BadRequest(new { message = "A type with that name already exists." });
        }

        type.Name = newName;
        type.MinimumQuantity = request.MinimumQuantity;

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return BadRequest(new { message = "A type with that name already exists." });
        }

        return Ok(new ItemTypeDto(type.Id, type.Name, type.MinimumQuantity));
    }

    // Blocked by the FK's Restrict behavior if items/purchases still reference this type —
    // checked up front so the caller gets a clear message instead of a raw DB error.
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var type = await db.ItemTypes.FindAsync(id);
        if (type is null)
        {
            return NotFound();
        }

        if (await db.Items.AnyAsync(i => i.ItemTypeId == id) ||
            await db.PurchaseItems.AnyAsync(p => p.ItemTypeId == id))
        {
            return BadRequest(new { message = "Cannot delete a type that still has registered items or purchases." });
        }

        db.ItemTypes.Remove(type);
        await db.SaveChangesAsync();

        return NoContent();
    }
}
