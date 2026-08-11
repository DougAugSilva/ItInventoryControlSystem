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
[Route("api/users")]
[Authorize(Roles = "Admin")]
public class UsersController(InventoryDbContext db) : ControllerBase
{
    // Protected admin account: cannot be removed nor have its name/password changed,
    // to guarantee there is always administrative access to the application.
    private const string ProtectedAdminUsername = "admin.besttechti";

    [HttpGet]
    public async Task<ActionResult<IEnumerable<UserDto>>> List()
    {
        var users = await db.Users
            .OrderBy(u => u.Username)
            .Select(u => new UserDto(u.Id, u.Username, u.FullName, u.IsAdmin, u.IsActive, u.CreatedAt))
            .ToListAsync();

        return Ok(users);
    }

    [HttpPost]
    public async Task<ActionResult<UserDto>> Create(CreateUserRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Username) ||
            string.IsNullOrWhiteSpace(request.FullName) ||
            string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { message = "Username, full name, and password are required." });
        }

        var newUsername = request.Username.Trim();
        if (await db.Users.AnyAsync(u => u.Username == newUsername))
        {
            return BadRequest(new { message = "A user with that name already exists." });
        }

        var passwordError = PasswordPolicy.Validate(request.Password);
        if (passwordError is not null)
        {
            return BadRequest(new { message = passwordError });
        }

        var user = new User
        {
            Username = newUsername,
            FullName = request.FullName.Trim(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            IsAdmin = request.IsAdmin,
        };

        db.Users.Add(user);

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // Safety net for the rare case of two concurrent requests passing the check
            // above at the same time: whoever hits the DB's unique index first wins, the
            // other gets this message instead of a 500 error.
            return BadRequest(new { message = "A user with that name already exists." });
        }

        return Ok(new UserDto(user.Id, user.Username, user.FullName, user.IsAdmin, user.IsActive, user.CreatedAt));
    }

    [HttpPut("{id:int}")]
    [EnableRateLimiting("SensitiveActions")]
    public async Task<ActionResult<UserDto>> Update(int id, UpdateUserRequest request)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null)
        {
            return NotFound();
        }

        var isProtectedAdmin = user.Username == ProtectedAdminUsername;

        if (isProtectedAdmin)
        {
            // The protected account's username/admin status never change through this screen —
            // only its password can, and only when another admin exists to fall back on.
            if (request.Username.Trim() != ProtectedAdminUsername)
            {
                return BadRequest(new { message = "The default administrator account cannot be renamed." });
            }

            if (!string.IsNullOrWhiteSpace(request.Password) &&
                await db.Users.CountAsync(u => u.IsAdmin && u.IsActive) <= 1)
            {
                return BadRequest(new
                {
                    message = "There must be at least one other active administrator before changing this account's password here.",
                });
            }
        }
        else
        {
            if (string.IsNullOrWhiteSpace(request.Username))
            {
                return BadRequest(new { message = "Username is required." });
            }

            var newUsername = request.Username.Trim();
            if (await db.Users.AnyAsync(u => u.Id != id && u.Username == newUsername))
            {
                return BadRequest(new { message = "A user with that name already exists." });
            }

            if (user.IsAdmin && !request.IsAdmin && await db.Users.CountAsync(u => u.IsAdmin && u.IsActive) <= 1)
            {
                return BadRequest(new { message = "The only active administrator account cannot be demoted." });
            }

            user.Username = newUsername;
            user.IsAdmin = request.IsAdmin;
        }

        if (!string.IsNullOrWhiteSpace(request.Password))
        {
            var passwordError = PasswordPolicy.Validate(request.Password);
            if (passwordError is not null)
            {
                return BadRequest(new { message = passwordError });
            }

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password);
        }

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return BadRequest(new { message = "A user with that name already exists." });
        }

        return Ok(new UserDto(user.Id, user.Username, user.FullName, user.IsAdmin, user.IsActive, user.CreatedAt));
    }

    // Deactivation keeps the account but blocks it from logging in — the reversible,
    // no-confirmation-required alternative to Delete below.
    [HttpPut("{id:int}/deactivate")]
    [EnableRateLimiting("SensitiveActions")]
    public async Task<ActionResult<UserDto>> Deactivate(int id)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null)
        {
            return NotFound();
        }

        if (id == CurrentUserId())
        {
            return BadRequest(new { message = "You cannot deactivate your own user." });
        }

        if (user.Username == ProtectedAdminUsername)
        {
            return BadRequest(new { message = "The default administrator account cannot be deactivated." });
        }

        if (user.IsAdmin && await db.Users.CountAsync(u => u.IsAdmin && u.IsActive) <= 1)
        {
            return BadRequest(new { message = "The only active administrator account cannot be deactivated." });
        }

        user.IsActive = false;
        await db.SaveChangesAsync();

        return Ok(new UserDto(user.Id, user.Username, user.FullName, user.IsAdmin, user.IsActive, user.CreatedAt));
    }

    [HttpPut("{id:int}/reactivate")]
    [EnableRateLimiting("SensitiveActions")]
    public async Task<ActionResult<UserDto>> Reactivate(int id)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null)
        {
            return NotFound();
        }

        user.IsActive = true;
        await db.SaveChangesAsync();

        return Ok(new UserDto(user.Id, user.Username, user.FullName, user.IsAdmin, user.IsActive, user.CreatedAt));
    }

    // Hard delete, gated behind the acting admin's own password (a step-up confirmation,
    // separate from the deactivate/reactivate toggle above). Item/Loan/Purchase/ItemHistory
    // authorship FKs are SetNull, so the user's name simply disappears from records they
    // touched instead of blocking the deletion or losing that history.
    [HttpDelete("{id:int}")]
    [EnableRateLimiting("SensitiveActions")]
    public async Task<IActionResult> Delete(int id, DeleteUserRequest request)
    {
        var actingAdmin = await db.Users.FindAsync(CurrentUserId());
        if (actingAdmin is null || !BCrypt.Net.BCrypt.Verify(request.AdminPassword, actingAdmin.PasswordHash))
        {
            return BadRequest(new { message = "Incorrect password." });
        }

        var user = await db.Users.FindAsync(id);
        if (user is null)
        {
            return NotFound();
        }

        if (id == CurrentUserId())
        {
            return BadRequest(new { message = "You cannot delete your own user." });
        }

        if (user.Username == ProtectedAdminUsername)
        {
            return BadRequest(new { message = "The default administrator account cannot be deleted." });
        }

        if (user.IsAdmin && await db.Users.CountAsync(u => u.IsAdmin && u.IsActive) <= 1)
        {
            return BadRequest(new { message = "The only active administrator account cannot be deleted." });
        }

        db.Users.Remove(user);
        await db.SaveChangesAsync();

        return NoContent();
    }

    private int CurrentUserId() => int.Parse(User.FindFirstValue("uid")!);
}
