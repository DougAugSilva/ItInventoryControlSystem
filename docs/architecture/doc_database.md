# Database

SQL Server, with the schema defined **Code First** by Entity Framework Core — meaning the source
of truth for the schema is the classes in `backend/Inventory.Api/Models/` plus the migrations
generated from them, not a hand-written SQL script.

## Where SQL Server actually runs today

The project has a `docker/docker-compose.yml` ready to bring up SQL Server in a container — that
is the intended setup for the project (see `doc_docker.md`). **But, in the current
development environment, the API points to a SQL Server instance installed natively on this
machine's Windows**, not the container. This works for development, but it's a configuration
specific to this machine (port, authentication mode, `sa` password) that doesn't exist anywhere
else — including the production Linux server. Details on why this matters in
[`doc_docker.md`](doc_docker.md).

The connection string itself (`ConnectionStrings:DefaultConnection`) is never versioned — it
lives in the backend's user-secrets (see `doc_backend.md`).

## Tables

| Table | Model | What it represents |
|---|---|---|
| `Users` | `User.cs` | System login. `Username` has a unique index; `IsAdmin` controls access to user management; `IsActive` gates login (reversible deactivation); `PasswordHash` stores a BCrypt hash, never the plain-text password. Deleting a user (with password confirmation, see `doc_backend.md`) is a real hard delete — the authorship columns below `SetNull` instead of blocking it |
| `ItemTypes` | `ItemType.cs` | Fixed list of item types (Phone, Laptop, etc.). `Name` has a unique index. Populated via a migration seed (`HasData`), not manual registration. `MinimumQuantity` (nullable) is the low-stock alert threshold shown on the Dashboard |
| `Items` | `Item.cs` | An inventory item: asset number, photo, type, model/brand, availability status, and condition |
| `Loans` | `Loan.cs` | An "outbound" record: item loaned out, by whom (`RegisteredByUserId`), to whom (`BorrowedBy`), when it goes out and when it's due back (`ReturnedAt` is null while still on loan). No longer has its own controller/page — the active loan for an item is embedded in `ItemDto.ActiveLoan` and shown on the Equipment page |
| `ItemHistoryEntries` | `ItemHistoryEntry.cs` | Chronological log per item: status/condition changes and free-text notes, each stamped with who made the change and when. Written automatically by `ItemsController` on `Create`/`Update` |
| `Purchases` | `Purchase.cs` | A recorded equipment purchase: invoice number, supplier, date, and who registered it |
| `PurchaseItems` | `PurchaseItem.cs` | One product line within a `Purchase`: description, quantity, unit price, and an optional link to `ItemType` |

Relationships (all configured in `InventoryDbContext.OnModelCreating`):
- `Item → ItemType` (N:1, `DeleteBehavior.Restrict` — won't allow deleting a type that has items;
  enforced in `ItemTypesController.Delete` with a friendly message before it ever reaches the DB)
- `Item → User` (N:1, who registered the item, nullable, `SetNull` — deleting the user clears this
  instead of blocking the deletion or losing the item)
- `Loan → Item` (N:1, `DeleteBehavior.Cascade` — deleting the item deletes its loan history)
- `Loan → User` (N:1, who registered the checkout, nullable, `SetNull`)
- `ItemHistoryEntry → Item` (N:1, `Cascade` — deleting the item deletes its history)
- `ItemHistoryEntry → User` (N:1, who made the change, nullable, `SetNull`)
- `PurchaseItem → Purchase` (N:1, `Cascade` — deleting the purchase deletes its product lines)
- `PurchaseItem → ItemType` (N:1, optional, `Restrict`)
- `Purchase → User` (N:1, who registered the purchase, nullable, `SetNull`)

## Migrations

Live in `backend/Inventory.Api/Data/Migrations/`, applied in order by filename timestamp. Notable
ones: `InitialCreate` (the 4 original tables, unique indexes, and the 21 seeded item types),
`AddUserIsActive` (deactivation), `AddItemHistoryAndMinimumQuantity`, `AddPurchases`, and
`MakeAuthorshipFksNullable` (switches the `*UserId` authorship columns above from `Restrict` to
nullable + `SetNull`, enabling real user deletion).

### Creating a new migration

Run from inside `backend/Inventory.Api`:

```bash
dotnet ef migrations add MigrationName
dotnet ef database update   # only if you want to apply it manually; in dev, Program.cs already applies it automatically
```

`InventoryDbContextFactory.cs` exists just for this: it lets the `dotnet ef` tool discover the
`DbContext` without needing to initialize the whole host (Kestrel, DI, etc.) — without it, the
`dotnet ef migrations add` command used to take minutes before timing out.

## `database/schema.sql`

This is an **export generated from the migrations**, kept only as a quick-reference copy of the
schema (see `database/README.md`) — it's never applied directly against a database. It reflects
the state of the migrations at the time it was generated; if new migrations are created, this
file can become stale. If you need an up-to-date schema, prefer regenerating it from the
migrations rather than hand-editing this file.
