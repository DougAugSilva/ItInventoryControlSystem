using Inventory.Api.Data;
using Inventory.Api.Dtos;
using Inventory.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Controllers;

[ApiController]
[Route("api/dashboard")]
[Authorize]
public class DashboardController(InventoryDbContext db) : ControllerBase
{
    // Groups every type by Available/Loaned/Unavailable count so the Dashboard can pair
    // "available" with "loaned" in a single chart (and derive a loaned-only chart from the
    // same response) instead of only showing one status at a time.
    [HttpGet("statistics")]
    [EnableRateLimiting("SensitiveActions")]
    public async Task<ActionResult<IEnumerable<DashboardStatisticsDto>>> Statistics(
        [FromQuery] ItemCondition? condition)
    {
        var query = db.Items.Include(i => i.ItemType).AsQueryable();

        if (condition is not null)
        {
            query = query.Where(i => i.Condition == condition);
        }

        var grouped = await query
            .GroupBy(i => new { i.ItemTypeId, i.ItemType!.Name })
            .Select(g => new
            {
                g.Key.Name,
                AvailableCount = g.Count(i => i.AvailabilityStatus == AvailabilityStatus.Available),
                LoanedCount = g.Count(i => i.AvailabilityStatus == AvailabilityStatus.Loaned),
                UnavailableCount = g.Count(i => i.AvailabilityStatus == AvailabilityStatus.Unavailable),
            })
            .OrderByDescending(g => g.AvailableCount + g.LoanedCount + g.UnavailableCount)
            .ToListAsync();

        var statistics = grouped.Select(g =>
            new DashboardStatisticsDto(g.Name, g.AvailableCount, g.LoanedCount, g.UnavailableCount));

        return Ok(statistics);
    }

    // Item types with a configured MinimumQuantity (see ItemTypesController) whose current
    // Available count has dropped to or below it — surfaced as a banner on the Dashboard.
    [HttpGet("alerts")]
    public async Task<ActionResult<IEnumerable<LowStockAlertDto>>> Alerts()
    {
        var alerts = await db.ItemTypes
            .Where(t => t.MinimumQuantity != null)
            .Select(t => new
            {
                t.Name,
                MinimumQuantity = t.MinimumQuantity!.Value,
                AvailableCount = t.Items.Count(i => i.AvailabilityStatus == AvailabilityStatus.Available),
            })
            .Where(t => t.AvailableCount <= t.MinimumQuantity)
            .OrderBy(t => t.Name)
            .Select(t => new LowStockAlertDto(t.Name, t.AvailableCount, t.MinimumQuantity))
            .ToListAsync();

        return Ok(alerts);
    }
}
