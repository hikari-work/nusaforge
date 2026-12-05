#Requires -Version 5.1
$ErrorActionPreference = "Stop"

function Write-Step($msg) { Write-Host "-> $msg" -ForegroundColor Yellow }
function Write-Ok($msg)   { Write-Host "OK $msg" -ForegroundColor Green }
function Write-Fail($msg) { Write-Host "ERR $msg" -ForegroundColor Red }
function Write-Info($msg) { Write-Host "   $msg" -ForegroundColor DarkGray }

Write-Host ""
Write-Host "Nusa Forge Installer" -ForegroundColor Red
Write-Host ""

# --- 1) Bun ---
Write-Step "Cek Bun..."
$bun = Get-Command bun -ErrorAction SilentlyContinue
if (-not $bun) {
    Write-Step "Bun belum ada, menginstal via bun.sh..."
    powershell -NoProfile -ExecutionPolicy Bypass -Command "irm bun.sh/install.ps1 | iex"
    $env:PATH = "$env:USERPROFILE\.bun\bin;$env:PATH"
    $bun = Get-Command bun -ErrorAction SilentlyContinue
    if (-not $bun) {
        Write-Fail "Gagal instal Bun. Buka https://bun.sh lalu install manual."
        exit 1
    }
    Write-Ok "Bun terpasang (restart terminal setelah ini)"
}
Write-Ok ("Bun " + (& bun --version))

# --- 2) dependencies ---
Set-Location $PSScriptRoot
Write-Step "Install dependencies..."
& bun install
if ($LASTEXITCODE -ne 0) { Write-Fail "bun install gagal"; exit 1 }
Write-Ok "Dependencies terpasang"

# --- 3) link global ---
Write-Step "Daftarkan perintah nusa-forge ke PATH global..."
& bun link
if ($LASTEXITCODE -ne 0) { Write-Fail "bun link gagal"; exit 1 }
Write-Ok "Perintah nusa-forge siap dipakai"

# --- 4) pastikan folder bun bin di PATH user ---
$bunBin = Join-Path $env:USERPROFILE ".bun\bin"
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if (-not $userPath -or $userPath -notlike "*$bunBin*") {
    Write-Step "Tambahkan $bunBin ke PATH (User)..."
    $newPath = if ($userPath) { "$($userPath.TrimEnd(';'));$bunBin" } else { $bunBin }
    [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
    Write-Ok "PATH diperbarui (perlu restart terminal)"
}

# --- 5) build binary standalone ---
Write-Step "Build binary standalone dist\nusa-forge.exe ..."
& bun build --compile --minify src/index.ts --outfile dist/nusa-forge.exe
if ($LASTEXITCODE -eq 0) {
    Write-Ok "Binary: $PSScriptRoot\dist\nusa-forge.exe"
} else {
    Write-Info "(build binary dilewati, tidak fatal)"
}

# --- 6) setup wizard ---
Write-Host ""
Write-Step "Menjalankan setup wizard..."
& bun run src/index.ts setup

Write-Host ""
Write-Ok "Instalasi selesai!"
Write-Host ""
Write-Host "  Buka terminal baru lalu jalankan:" -ForegroundColor Cyan
Write-Host "    nusa-forge" -ForegroundColor White
Write-Host "  atau binary langsung:" -ForegroundColor Cyan
Write-Host "    .\dist\nusa-forge.exe" -ForegroundColor White
Write-Host ""