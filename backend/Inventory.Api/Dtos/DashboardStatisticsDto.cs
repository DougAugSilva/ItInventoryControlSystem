namespace Inventory.Api.Dtos;

public record DashboardStatisticsDto(string TypeName, int AvailableCount, int LoanedCount, int UnavailableCount);

public record LowStockAlertDto(string TypeName, int AvailableCount, int MinimumQuantity);
