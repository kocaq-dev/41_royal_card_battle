$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath($PSScriptRoot)
$basePort = 8765
$port = $null
$listener = $null

function Get-MimeType([string]$path) {
    switch ([System.IO.Path]::GetExtension($path).ToLowerInvariant()) {
        '.html' { 'text/html; charset=utf-8'; break }
        '.htm'  { 'text/html; charset=utf-8'; break }
        '.css'  { 'text/css; charset=utf-8'; break }
        '.js'   { 'application/javascript; charset=utf-8'; break }
        '.json' { 'application/json; charset=utf-8'; break }
        '.svg'  { 'image/svg+xml'; break }
        '.png'  { 'image/png'; break }
        '.jpg'  { 'image/jpeg'; break }
        '.jpeg' { 'image/jpeg'; break }
        '.webp' { 'image/webp'; break }
        '.gif'  { 'image/gif'; break }
        '.mp3'  { 'audio/mpeg'; break }
        '.wav'  { 'audio/wav'; break }
        '.ico'  { 'image/x-icon'; break }
        default { 'application/octet-stream' }
    }
}

try {
    if (-not (Test-Path -LiteralPath (Join-Path $root 'index.html'))) {
        throw 'index.html tidak ditemukan. Ekstrak seluruh isi ZIP sebelum menjalankan game.'
    }

    foreach ($candidate in $basePort..($basePort + 20)) {
        $candidateListener = $null
        try {
            $candidateListener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $candidate)
            $candidateListener.Start()
            $listener = $candidateListener
            $port = $candidate
            break
        } catch {
            if ($candidateListener) { $candidateListener.Stop() }
            Write-Host "[INFO] Port $candidate sedang dipakai, mencoba port berikutnya..." -ForegroundColor Yellow
        }
    }
    if (-not $listener) {
        throw "Tidak ada port kosong antara $basePort dan $($basePort + 20). Tutup jendela game lama lalu coba lagi."
    }
    $url = "http://127.0.0.1:$port/"
    Write-Host "[OK] Server aktif: $url" -ForegroundColor Green
    Write-Host '[INFO] Browser akan dibuka. Biarkan jendela ini tetap menyala.'
    Write-Host '[INFO] Untuk menghentikan server, tekan Ctrl+C di jendela ini.'
    Start-Process $url

    while ($listener.Server.IsBound) {
        $client = $listener.AcceptTcpClient()
        try {
            $client.ReceiveTimeout = 3000
            $client.SendTimeout = 5000
            $stream = $client.GetStream()
            $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
            $requestLine = $reader.ReadLine()
            if ([string]::IsNullOrWhiteSpace($requestLine)) { $client.Close(); continue }
            while ($true) {
                $headerLine = $reader.ReadLine()
                if ([string]::IsNullOrEmpty($headerLine)) { break }
            }

            $parts = $requestLine.Split(' ')
            $method = $parts[0]
            $requestPath = if ($parts.Length -gt 1) { $parts[1].Split('?')[0] } else { '/' }
            if ($method -ne 'GET' -and $method -ne 'HEAD') {
                $body = [System.Text.Encoding]::UTF8.GetBytes('Method Not Allowed')
                $status = '405 Method Not Allowed'
                $mime = 'text/plain; charset=utf-8'
            } else {
                $decoded = [System.Uri]::UnescapeDataString($requestPath)
                if ($decoded -eq '/') { $decoded = '/index.html' }
                $relative = $decoded.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
                $file = [System.IO.Path]::GetFullPath((Join-Path $root $relative))
                if (-not $file.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
                    $body = [System.Text.Encoding]::UTF8.GetBytes('Forbidden')
                    $status = '403 Forbidden'
                    $mime = 'text/plain; charset=utf-8'
                } elseif (Test-Path -LiteralPath $file -PathType Leaf) {
                    $body = [System.IO.File]::ReadAllBytes($file)
                    $status = '200 OK'
                    $mime = Get-MimeType $file
                } else {
                    $body = [System.Text.Encoding]::UTF8.GetBytes('Not Found')
                    $status = '404 Not Found'
                    $mime = 'text/plain; charset=utf-8'
                }
            }

            $cache = if ($status -eq '200 OK' -and $mime -match '^(image|audio)/') { 'public, max-age=3600' } else { 'no-store' }
            $head = "HTTP/1.1 $status`r`nContent-Type: $mime`r`nContent-Length: $($body.Length)`r`nCache-Control: $cache`r`nConnection: close`r`n`r`n"
            $headBytes = [System.Text.Encoding]::ASCII.GetBytes($head)
            $stream.Write($headBytes, 0, $headBytes.Length)
            if ($method -ne 'HEAD') { $stream.Write($body, 0, $body.Length) }
            $stream.Flush()
            $reader.Dispose()
        } catch {
            Write-Host "[WARN] Request gagal: $($_.Exception.Message)" -ForegroundColor Yellow
        } finally {
            $client.Close()
        }
    }
} catch {
    Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
    exit 1
} finally {
    if ($listener) { $listener.Stop() }
}
