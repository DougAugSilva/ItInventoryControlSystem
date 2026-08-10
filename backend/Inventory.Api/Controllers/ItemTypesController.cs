using Inventory.Api.Data;
using Inventory.Api.Dtos;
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

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ItemTypeDto>> Update(int id, UpdateItemTypeRequest request)
    {
        var type = await db.ItemTypes.FindAsync(id);
        if (type is null)
        {
            return NotFound();
        }

        if (request.MinimumQuantity is < 0)
        {
            return BadRequest(new { message = "Minimum quantity cannot be negative." });
        }

        type.MinimumQuantity = request.MinimumQuantity;
        await db.SaveChangesAsync();

        return Ok(new ItemTypeDto(type.Id, type.Name, type.MinimumQuantity));
    }
}
