using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Inventory.Api.Data;
using Inventory.Api.Dtos;
using Inventory.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace Inventory.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(InventoryDbContext db, JwtService jwtService) : ControllerBase
{
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("Login")]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest request)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Username == request.Username);

        if (user is null || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            return Unauthorized(new { message = "Invalid username or password." });
        }

        if (!user.IsActive)
        {
            return Unauthorized(new { message = "This account has been deactivated." });
        }

        var token = jwtService.GenerateToken(user);
        return Ok(new LoginResponse(token, user.Username, user.FullName, user.IsAdmin));
    }

    [HttpGet("me")]
    [Authorize]
    public ActionResult<object> Me()
    {
        var fullName = User.FindFirstValue(JwtRegisteredClaimNames.Name);
        var username = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        var isAdmin = User.IsInRole("Admin");
        return Ok(new { username, fullName, isAdmin });
    }

    // Self-service password change, available to every logged-in user (including
    // admin.besttechti, which UsersController otherwise blocks from any edit).
    [HttpPut("change-password")]
    [Authorize]
    [EnableRateLimiting("SensitiveActions")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        var userId = int.Parse(User.FindFirstValue("uid")!);
        var user = await db.Users.FindAsync(userId);
        if (user is null)
        {
            return NotFound();
        }

        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
        {
            return BadRequest(new { message = "Current password is incorrect." });
        }

        var passwordError = PasswordPolicy.Validate(request.NewPassword);
        if (passwordError is not null)
        {
            return BadRequest(new { message = passwordError });
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        await db.SaveChangesAsync();

        return NoContent();
    }
}
