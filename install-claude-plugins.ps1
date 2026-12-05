# install-claude-plugins.ps1
# Installs 5 Claude Code plugins (user scope):
#   HyperFrames, PPT Master, Taste, Impeccable, frontend-design
#
# Run from a normal PowerShell window (NOT inside Claude Code):
#   powershell -ExecutionPolicy Bypass -File .\install-claude-plugins.ps1

$ErrorActionPreference = 'Continue'

# Marketplace repo -> plugin@marketplace (names verified against each repo's .claude-plugin/marketplace.json)
$plugins = @(
    @{ Name = 'HyperFrames';     Repo = 'heygen-com/hyperframes';            Id = 'hyperframes@hyperframes' },
    @{ Name = 'PPT Master';      Repo = 'hugohe3/ppt-master';                Id = 'ppt-master@ppt-master' },
    @{ Name = 'Taste';           Repo = 'Leonxlnx/taste-skill';              Id = 'taste-skill@taste-skill' },
    @{ Name = 'Impeccable';      Repo = 'pbakaus/impeccable';                Id = 'impeccable@impeccable' },
    @{ Name = 'frontend-design'; Repo = 'anthropics/claude-plugins-official'; Id = 'frontend-design@claude-plugins-official' }
)

function Test-Cmd($name) { [bool](Get-Command $name -ErrorAction SilentlyContinue) }

function Invoke-Native {
    # Runs a native command, returns @{ Code; Output } without throwing on stderr
    param([string]$Exe, [string[]]$ArgList)
    $out = & $Exe @ArgList 2>&1 | ForEach-Object { "$_" }
    return @{ Code = $LASTEXITCODE; Output = ($out -join "`n") }
}

# ---------- 1. Prerequisites ----------
Write-Host "`n== Checking prerequisites ==" -ForegroundColor Cyan

$missing = @()
foreach ($c in 'claude', 'git') {
    if (Test-Cmd $c) { Write-Host "  [ok] $c" -ForegroundColor Green }
    else { Write-Host "  [missing] $c" -ForegroundColor Red; $missing += $c }
}
if ($missing.Count -gt 0) {
    Write-Host "`nInstall the missing tools and run again: $($missing -join ', ')" -ForegroundColor Red
    exit 1
}

# Python: needed by PPT Master's post-processing scripts
$python = $null
foreach ($c in 'python', 'py') {
    if (Test-Cmd $c) {
        $v = Invoke-Native $c @('--version')
        if ($v.Code -eq 0 -and $v.Output -match 'Python 3') { $python = $c; break }
    }
}
if ($python) { Write-Host "  [ok] python ($python)" -ForegroundColor Green }
else { Write-Host "  [warn] Python 3 not found. PPT Master will install, but its scripts won't work until you install Python 3.10+." -ForegroundColor Yellow }

# Node 22.19+ and FFmpeg: needed by HyperFrames to render video
if (Test-Cmd 'node') {
    $nv = (Invoke-Native 'node' @('--version')).Output.Trim().TrimStart('v')
    try {
        if ([version]$nv -ge [version]'22.19.0') { Write-Host "  [ok] node $nv" -ForegroundColor Green }
        else { Write-Host "  [warn] node $nv found. HyperFrames needs 22.19 or newer." -ForegroundColor Yellow }
    } catch { Write-Host "  [warn] couldn't parse node version '$nv'" -ForegroundColor Yellow }
} else { Write-Host "  [warn] Node.js not found. HyperFrames needs Node 22.19+ to render." -ForegroundColor Yellow }

if (Test-Cmd 'ffmpeg') { Write-Host "  [ok] ffmpeg" -ForegroundColor Green }
else { Write-Host "  [warn] FFmpeg not found. HyperFrames needs it to render MP4 (winget install Gyan.FFmpeg)." -ForegroundColor Yellow }

# ---------- 2. Marketplaces + plugins ----------
$results = @()
foreach ($p in $plugins) {
    Write-Host "`n== $($p.Name) ==" -ForegroundColor Cyan

    Write-Host "  adding marketplace $($p.Repo) ..."
    $m = Invoke-Native 'claude' @('plugin', 'marketplace', 'add', $p.Repo)
    if ($m.Code -ne 0 -and $m.Output -notmatch 'already') {
        # Not fatal: the marketplace may already be registered under the same name
        Write-Host "  marketplace add returned $($m.Code): $($m.Output)" -ForegroundColor Yellow
    }

    Write-Host "  installing $($p.Id) ..."
    $i = Invoke-Native 'claude' @('plugin', 'install', $p.Id)
    if ($i.Code -eq 0 -or $i.Output -match 'already installed') {
        Write-Host "  [ok] $($p.Name)" -ForegroundColor Green
        $results += [pscustomobject]@{ Plugin = $p.Name; Status = 'installed'; Note = '' }
    } else {
        Write-Host "  [failed] $($i.Output)" -ForegroundColor Red
        $results += [pscustomobject]@{ Plugin = $p.Name; Status = 'FAILED'; Note = "try in Claude Code: /plugin install $($p.Id)" }
    }
}

# ---------- 3. PPT Master Python dependencies ----------
$ppt = $results | Where-Object { $_.Plugin -eq 'PPT Master' }
if ($ppt.Status -eq 'installed' -and $python) {
    Write-Host "`n== PPT Master Python dependencies ==" -ForegroundColor Cyan
    $pluginsDir = Join-Path $env:USERPROFILE '.claude\plugins'
    $req = Get-ChildItem -Path $pluginsDir -Recurse -Filter 'requirements.txt' -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -match 'ppt-master' } |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($req) {
        Write-Host "  pip install -r $($req.FullName)"
        $pipArgs = @('-m', 'pip', 'install', '-r', $req.FullName)
        if ($python -eq 'py') { $pipArgs = @('-3') + $pipArgs }
        $r = Invoke-Native $python $pipArgs
        if ($r.Code -eq 0) { Write-Host "  [ok] dependencies installed" -ForegroundColor Green }
        else {
            Write-Host "  [failed] pip: $($r.Output)" -ForegroundColor Red
            $ppt.Note = "pip failed: run '$python -m pip install -r `"$($req.FullName)`"'"
        }
    } else {
        Write-Host "  requirements.txt not found under $pluginsDir" -ForegroundColor Yellow
        $ppt.Note = 'run pip install -r requirements.txt inside the plugin folder'
    }
} elseif ($ppt.Status -eq 'installed') {
    $ppt.Note = 'install Python, then pip install -r requirements.txt in the plugin folder'
}

# ---------- 4. Summary ----------
Write-Host "`n== Summary ==" -ForegroundColor Cyan
$results | Format-Table -AutoSize
Write-Host "Restart Claude Code to load the plugins. Check them with /plugin."
