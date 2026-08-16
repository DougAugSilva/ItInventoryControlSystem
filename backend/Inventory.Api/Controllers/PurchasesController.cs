using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Inventory.Api.Data;
using Inventory.Api.Dtos;
using Inventory.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Controllers;

[ApiController]
[Route("api/purchases")]
[Authorize(Roles = "Admin")]
public class PurchasesController(InventoryDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<PurchaseDto>>> List()
    {
        var purchases = await db.Purchases
            .Include(p => p.CreatedByUser)
            .Include(p => p.Items).ThenInclude(i => i.ItemType)
            .OrderByDescending(p => p.PurchaseDate)
            .ToListAsync();

        return Ok(purchases.Select(MapToDto));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PurchaseDto>> GetById(int id)
    {
        var purchase = await db.Purchases
            .Include(p => p.CreatedByUser)
            .Include(p => p.Items).ThenInclude(i => i.ItemType)
            .FirstOrDefaultAsync(p => p.Id == id);

        return purchase is null ? NotFound() : Ok(MapToDto(purchase));
    }

    [HttpPost]
    public async Task<ActionResult<PurchaseDto>> Create(CreatePurchaseRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.InvoiceNumber))
        {
            return BadRequest(new { message = "Invoice number is required." });
        }

        if (request.Items is null || request.Items.Count == 0)
        {
            return BadRequest(new { message = "At least one product is required." });
        }

        foreach (var item in request.Items)
        {
            if (string.IsNullOrWhiteSpace(item.Description))
            {
                return BadRequest(new { message = "Every product needs a description." });
            }

            if (item.Quantity <= 0)
            {
                return BadRequest(new { message = "Quantity must be greater than zero." });
            }

            if (item.ItemTypeId is not null && !await db.ItemTypes.AnyAsync(t => t.Id == item.ItemTypeId))
            {
                return BadRequest(new { message = "Invalid item type." });
            }
        }

        var purchase = new Purchase
        {
            InvoiceNumber = request.InvoiceNumber.Trim(),
            Supplier = string.IsNullOrWhiteSpace(request.Supplier) ? null : request.Supplier.Trim(),
            PurchaseDate = request.PurchaseDate,
            CreatedByUserId = CurrentUserId(),
            CreatedByName = CurrentUserFullName(),
            Items = request.Items.Select(i => new PurchaseItem
            {
                ItemTypeId = i.ItemTypeId,
                Description = i.Description.Trim(),
                Quantity = i.Quantity,
                UnitPrice = i.UnitPrice,
            }).ToList(),
        };

        db.Purchases.Add(purchase);
        await db.SaveChangesAsync();

        return await GetById(purchase.Id);
    }

    private int CurrentUserId() => int.Parse(User.FindFirstValue("uid")!);

    private string? CurrentUserFullName() => User.FindFirstValue(JwtRegisteredClaimNames.Name);

    private static PurchaseDto MapToDto(Purchase purchase) => new(
        purchase.Id,
        purchase.InvoiceNumber,
        purchase.Supplier,
        purchase.PurchaseDate,
        purchase.CreatedAt,
        purchase.CreatedByUser?.FullName ?? purchase.CreatedByName ?? "Deleted user",
        purchase.Items.Select(i => new PurchaseItemDto(
            i.Id, i.ItemTypeId, i.ItemType?.Name, i.Description, i.Quantity, i.UnitPrice)));
}
