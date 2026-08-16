using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Inventory.Api.Data;
using Inventory.Api.Dtos;
using Inventory.Api.Models;
using Inventory.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Controllers;

[ApiController]
[Route("api/items")]
[Authorize]
public class ItemsController(InventoryDbContext db, PhotoStorageService photoStorage) : ControllerBase
{
    // Used to sort by condition/status alphabetically by their displayed label rather than by
    // the underlying enum's numeric value (the two don't always agree — see Condition below).
    private static readonly Dictionary<ItemCondition, string> ConditionLabels = new()
    {
        [ItemCondition.New] = "New",
        [ItemCondition.Used] = "Used",
        [ItemCondition.Defective] = "Under Maintenance",
        [ItemCondition.Broken] = "Broken",
    };

    private static readonly Dictionary<AvailabilityStatus, string> StatusLabels = new()
    {
        [AvailabilityStatus.Available] = "Available",
        [AvailabilityStatus.Loaned] = "Loaned",
        [AvailabilityStatus.Unavailable] = "Unavailable",
    };

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ItemDto>>> List(
        [FromQuery] string? search,
        [FromQuery] int? itemTypeId,
        [FromQuery] AvailabilityStatus? status,
        [FromQuery] ItemCondition? condition,
        [FromQuery] string? sort,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortDir,
        [FromQuery] int? skip,
        [FromQuery] int? take)
    {
        var query = ApplyFilters(
            db.Items.Include(i => i.ItemType).Include(i => i.CreatedByUser).Include(i => i.Loans),
            search,
            itemTypeId,
            status,
            condition);

        var items = await query.ToListAsync();
        items = SortItems(items, sort, sortBy, sortDir);

        Response.Headers.Append("X-Total-Count", items.Count.ToString());

        if (skip is not null)
        {
            items = items.Skip(skip.Value).ToList();
        }

        if (take is not null)
        {
            items = items.Take(take.Value).ToList();
        }

        return Ok(items.Select(MapToDto));
    }

    // sortBy/sortDir drive the Equipment page's clickable column headers. When absent, falls
    // back to the legacy `sort=recent` flag (still used by SearchBar and the aggregate view's
    // full-item fetch) so those callers keep their existing behavior unchanged.
    private static List<Item> SortItems(List<Item> items, string? sort, string? sortBy, string? sortDir)
    {
        if (sortBy is null)
        {
            return sort == "recent"
                ? items.OrderByDescending(i => i.CreatedAt).ToList()
                : items.OrderBy(i => i.ModelBrand, StringComparer.OrdinalIgnoreCase).ToList();
        }

        var descending = sortDir == "desc" || (sortBy == "date" && sortDir is null);

        IOrderedEnumerable<Item> Order<TKey>(Func<Item, TKey> keySelector, IComparer<TKey>? comparer = null) =>
            descending
                ? items.OrderByDescending(keySelector, comparer)
                : items.OrderBy(keySelector, comparer);

        return sortBy switch
        {
            "item" => Order(i => i.ModelBrand, StringComparer.OrdinalIgnoreCase).ToList(),
            "status" => Order(i => StatusLabels[i.AvailabilityStatus], StringComparer.OrdinalIgnoreCase).ToList(),
            "condition" => Order(i => ConditionLabels[i.Condition], StringComparer.OrdinalIgnoreCase).ToList(),
            "registeredBy" => Order(i => i.CreatedByUser?.FullName ?? i.CreatedByName ?? string.Empty, StringComparer.OrdinalIgnoreCase).ToList(),
            "date" => Order(i => i.CreatedAt).ToList(),
            _ => items,
        };
    }

    // Pivot-table-style aggregation for the Equipment page: same filters as List, but grouped
    // by type/condition/status into a single count per group instead of one row per item.
    [HttpGet("aggregate")]
    public async Task<ActionResult<IEnumerable<ItemAggregateDto>>> Aggregate(
        [FromQuery] string? search,
        [FromQuery] int? itemTypeId,
        [FromQuery] AvailabilityStatus? status,
        [FromQuery] ItemCondition? condition,
        [FromQuery] string groupBy = "type")
    {
        var query = ApplyFilters(db.Items.Include(i => i.ItemType), search, itemTypeId, status, condition);

        var grouped = groupBy switch
        {
            "condition" => await query
                .GroupBy(i => i.Condition)
                .Select(g => new { Label = g.Key.ToString(), Count = g.Count() })
                .ToListAsync(),
            "status" => await query
                .GroupBy(i => i.AvailabilityStatus)
                .Select(g => new { Label = g.Key.ToString(), Count = g.Count() })
                .ToListAsync(),
            _ => await query
                .GroupBy(i => i.ItemType!.Name)
                .Select(g => new { Label = g.Key, Count = g.Count() })
                .ToListAsync(),
        };

        var aggregate = grouped
            .OrderByDescending(g => g.Count)
            .Select(g => new ItemAggregateDto(g.Label, g.Count));

        return Ok(aggregate);
    }

    private static IQueryable<Item> ApplyFilters(
        IQueryable<Item> query,
        string? search,
        int? itemTypeId,
        AvailabilityStatus? status,
        ItemCondition? condition)
    {
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(i =>
                i.ModelBrand.Contains(term) ||
                (i.AdditionalInfo != null && i.AdditionalInfo.Contains(term)) ||
                (i.ItemType != null && i.ItemType.Name.Contains(term)) ||
                (i.AssetNumber != null && i.AssetNumber.Contains(term)));
        }

        if (itemTypeId is not null)
        {
            query = query.Where(i => i.ItemTypeId == itemTypeId);
        }

        if (status is not null)
        {
            query = query.Where(i => i.AvailabilityStatus == status);
        }

        if (condition is not null)
        {
            query = query.Where(i => i.Condition == condition);
        }

        return query;
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ItemDto>> GetById(int id)
    {
        var item = await db.Items
            .Include(i => i.ItemType)
            .Include(i => i.CreatedByUser)
            .Include(i => i.Loans)
            .FirstOrDefaultAsync(i => i.Id == id);

        return item is null ? NotFound() : Ok(MapToDto(item));
    }

    // Only admins register new items; regular users may only update existing ones
    // (status/condition changes, loans — "inventory movements", not registrations).
    // Quantity > 1 registers several identical items at once (e.g. a batch of mice bought
    // together) — each still gets its own row, loan (if any), and history entry.
    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IEnumerable<ItemDto>>> Create([FromForm] ItemFormDto form)
    {
        var validationError = await ValidateAsync(form, currentCheckoutDate: null);
        if (validationError is not null)
        {
            return BadRequest(new { message = validationError });
        }

        if (form.Quantity is < 1 or > 1000)
        {
            return BadRequest(new { message = "Quantity must be between 1 and 1000." });
        }

        if (form.Quantity > 1 && !string.IsNullOrWhiteSpace(form.AssetNumber))
        {
            return BadRequest(new { message = "Asset number cannot be set when registering more than one item at once." });
        }

        string? photoUrl = null;
        if (form.Photo is not null)
        {
            try
            {
                photoUrl = await photoStorage.SaveAsync(form.Photo);
            }
            catch (InvalidPhotoException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        var createdIds = new List<int>();
        var currentUserFullName = CurrentUserFullName();

        for (var i = 0; i < form.Quantity; i++)
        {
            var item = new Item
            {
                AssetNumber = form.AssetNumber,
                PhotoUrl = photoUrl,
                ItemTypeId = form.ItemTypeId,
                ModelBrand = form.ModelBrand,
                AdditionalInfo = form.AdditionalInfo,
                AvailabilityStatus = form.AvailabilityStatus,
                Condition = form.Condition,
                CreatedByUserId = CurrentUserId(),
                CreatedByName = currentUserFullName,
            };

            db.Items.Add(item);
            await db.SaveChangesAsync();

            if (form.AvailabilityStatus == AvailabilityStatus.Loaned)
            {
                db.Loans.Add(NewLoan(item.Id, form));
            }

            db.ItemHistoryEntries.Add(new ItemHistoryEntry
            {
                ItemId = item.Id,
                ChangedByUserId = CurrentUserId(),
                ChangedByName = currentUserFullName,
                Note = form.Note,
                NewStatus = form.AvailabilityStatus,
                NewCondition = form.Condition,
            });
            await db.SaveChangesAsync();

            createdIds.Add(item.Id);
        }

        var createdItems = await db.Items
            .Include(i => i.ItemType)
            .Include(i => i.CreatedByUser)
            .Include(i => i.Loans)
            .Where(i => createdIds.Contains(i.Id))
            .ToListAsync();

        return Ok(createdItems.Select(MapToDto));
    }

    [HttpPut("{id:int}")]
    [EnableRateLimiting("SensitiveActions")]
    public async Task<ActionResult<ItemDto>> Update(int id, [FromForm] ItemFormDto form)
    {
        var item = await db.Items.Include(i => i.Loans).FirstOrDefaultAsync(i => i.Id == id);
        if (item is null)
        {
            return NotFound();
        }

        var currentOpenLoan = item.Loans.FirstOrDefault(e => e.ReturnedAt == null);

        var validationError = await ValidateAsync(form, currentCheckoutDate: currentOpenLoan?.CheckoutDate);
        if (validationError is not null)
        {
            return BadRequest(new { message = validationError });
        }

        var previousStatus = item.AvailabilityStatus;
        var previousCondition = item.Condition;

        item.AssetNumber = form.AssetNumber;
        item.ItemTypeId = form.ItemTypeId;
        item.ModelBrand = form.ModelBrand;
        item.AdditionalInfo = form.AdditionalInfo;
        item.AvailabilityStatus = form.AvailabilityStatus;
        item.Condition = form.Condition;
        item.UpdatedAt = DateTime.UtcNow;

        if (form.Photo is not null)
        {
            try
            {
                item.PhotoUrl = await photoStorage.SaveAsync(form.Photo);
            }
            catch (InvalidPhotoException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        if (form.AvailabilityStatus == AvailabilityStatus.Loaned)
        {
            if (currentOpenLoan is not null)
            {
                currentOpenLoan.ReturnDueDate = form.ReturnDueDate;
                currentOpenLoan.Technician = form.Technician!;
                currentOpenLoan.BorrowedBy = form.BorrowedBy!;
            }
            else
            {
                db.Loans.Add(NewLoan(item.Id, form));
            }
        }
        else if (previousStatus == AvailabilityStatus.Loaned && currentOpenLoan is not null)
        {
            currentOpenLoan.ReturnedAt = DateTime.UtcNow;
        }

        var statusChanged = previousStatus != item.AvailabilityStatus;
        var conditionChanged = previousCondition != item.Condition;
        if (statusChanged || conditionChanged || !string.IsNullOrWhiteSpace(form.Note))
        {
            db.ItemHistoryEntries.Add(new ItemHistoryEntry
            {
                ItemId = item.Id,
                ChangedByUserId = CurrentUserId(),
                ChangedByName = CurrentUserFullName(),
                Note = form.Note,
                PreviousStatus = statusChanged ? previousStatus : null,
                NewStatus = statusChanged ? item.AvailabilityStatus : null,
                PreviousCondition = conditionChanged ? previousCondition : null,
                NewCondition = conditionChanged ? item.Condition : null,
            });
        }

        await db.SaveChangesAsync();
        return await GetById(item.Id);
    }

    [HttpGet("{id:int}/history")]
    public async Task<ActionResult<IEnumerable<ItemHistoryDto>>> GetHistory(int id)
    {
        if (!await db.Items.AnyAsync(i => i.Id == id))
        {
            return NotFound();
        }

        var history = await db.ItemHistoryEntries
            .Include(h => h.ChangedByUser)
            .Where(h => h.ItemId == id)
            .OrderByDescending(h => h.ChangedAt)
            .Select(h => new ItemHistoryDto(
                h.ChangedAt,
                h.ChangedByUser != null ? h.ChangedByUser.FullName : h.ChangedByName ?? "Deleted user",
                h.Note,
                h.PreviousStatus,
                h.NewStatus,
                h.PreviousCondition,
                h.NewCondition))
            .ToListAsync();

        return Ok(history);
    }

    private Loan NewLoan(int itemId, ItemFormDto form) => new()
    {
        ItemId = itemId,
        ReturnDueDate = form.ReturnDueDate,
        Technician = form.Technician!,
        BorrowedBy = form.BorrowedBy!,
        RegisteredByUserId = CurrentUserId(),
        RegisteredByName = CurrentUserFullName(),
    };

    private async Task<string?> ValidateAsync(ItemFormDto form, DateTime? currentCheckoutDate)
    {
        if (!await db.ItemTypes.AnyAsync(t => t.Id == form.ItemTypeId))
        {
            return "Invalid item type.";
        }

        if (string.IsNullOrWhiteSpace(form.ModelBrand))
        {
            return "Model and brand are required.";
        }

        if (form.AvailabilityStatus == AvailabilityStatus.Loaned &&
            (string.IsNullOrWhiteSpace(form.Technician) || string.IsNullOrWhiteSpace(form.BorrowedBy)))
        {
            return "For loaned items, inform the responsible technician and who it was loaned to.";
        }

        if (form.AvailabilityStatus == AvailabilityStatus.Loaned && form.ReturnDueDate is not null)
        {
            var checkoutDate = currentCheckoutDate ?? DateTime.UtcNow;
            if (form.ReturnDueDate.Value.Date < checkoutDate.Date)
            {
                return "The return due date cannot be earlier than the date the item was loaned out.";
            }
        }

        return null;
    }

    private int CurrentUserId() => int.Parse(User.FindFirstValue("uid")!);

    private string? CurrentUserFullName() => User.FindFirstValue(JwtRegisteredClaimNames.Name);

    private static ItemDto MapToDto(Item item)
    {
        var openLoan = item.Loans?.FirstOrDefault(e => e.ReturnedAt == null);

        return new ItemDto(
            item.Id,
            item.AssetNumber,
            item.PhotoUrl,
            item.ItemTypeId,
            item.ItemType?.Name ?? string.Empty,
            item.ModelBrand,
            item.AdditionalInfo,
            item.AvailabilityStatus,
            item.Condition,
            item.CreatedAt,
            item.CreatedByUser?.FullName ?? item.CreatedByName ?? "Deleted user",
            openLoan is null
                ? null
                : new LoanInfoDto(openLoan.ReturnDueDate, openLoan.Technician, openLoan.BorrowedBy));
    }
}
