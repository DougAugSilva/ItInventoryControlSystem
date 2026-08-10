namespace Inventory.Api.Dtos;

public record DashboardStatisticsDto(string TypeName, int Count);

public record LowStockAlertDto(string TypeName, int AvailableCount, int MinimumQuantity);
