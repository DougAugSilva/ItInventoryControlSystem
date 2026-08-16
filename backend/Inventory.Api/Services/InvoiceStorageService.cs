namespace Inventory.Api.Services;

public class InvalidInvoiceException(string message) : Exception(message);

public class InvoiceStorageService(IWebHostEnvironment env)
{
    // Same magic-byte approach as PhotoStorageService: the Content-Type header is a client-side
    // claim, so real validation checks the file's binary signature instead.
    private static readonly (byte[] Signature, string Extension)[] AllowedSignatures =
    [
        ([0xFF, 0xD8, 0xFF], ".jpg"),
        ([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], ".png"),
        ([0x25, 0x50, 0x44, 0x46], ".pdf"),
    ];

    private const long MaxSizeBytes = 10 * 1024 * 1024;

    public async Task<string> SaveAsync(IFormFile file)
    {
        if (file.Length == 0)
        {
            throw new InvalidInvoiceException("The invoice file is empty.");
        }

        if (file.Length > MaxSizeBytes)
        {
            throw new InvalidInvoiceException("The invoice file exceeds the 10MB limit.");
        }

        var extension = await DetectExtensionAsync(file);
        if (extension is null)
        {
            throw new InvalidInvoiceException("The invoice must be a PDF, XML, JPG, or PNG file.");
        }

        var webRoot = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
        var destinationFolder = Path.Combine(webRoot, "uploads", "invoices");
        Directory.CreateDirectory(destinationFolder);

        var fileName = $"{Guid.NewGuid()}{extension}";
        var fullPath = Path.Combine(destinationFolder, fileName);

        await using var stream = new FileStream(fullPath, FileMode.Create);
        await file.CopyToAsync(stream);

        return $"/uploads/invoices/{fileName}";
    }

    private static async Task<string?> DetectExtensionAsync(IFormFile file)
    {
        var maxSignatureLength = AllowedSignatures.Max(a => a.Signature.Length);
        var header = new byte[maxSignatureLength];

        await using var stream = file.OpenReadStream();
        var bytesRead = await stream.ReadAsync(header);

        foreach (var (signature, extension) in AllowedSignatures)
        {
            if (bytesRead >= signature.Length && header.AsSpan(0, signature.Length).SequenceEqual(signature))
            {
                return extension;
            }
        }

        // XML has no reliable magic byte — best-effort sniff instead: skip a possible UTF-8 BOM
        // and any leading whitespace, and require the file to actually start with a tag.
        var offset = bytesRead >= 3 && header[0] == 0xEF && header[1] == 0xBB && header[2] == 0xBF ? 3 : 0;
        for (var i = offset; i < bytesRead; i++)
        {
            if (char.IsWhiteSpace((char)header[i]))
            {
                continue;
            }

            return header[i] == '<' ? ".xml" : null;
        }

        return null;
    }
}
