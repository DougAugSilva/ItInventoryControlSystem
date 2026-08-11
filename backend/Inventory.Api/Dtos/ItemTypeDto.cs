namespace Inventory.Api.Dtos;

public record ItemTypeDto(int Id, string Name, int? MinimumQuantity);

public record UpdateItemTypeRequest(string Name, int? MinimumQuantity);

public record CreateItemTypeRequest(string Name);
