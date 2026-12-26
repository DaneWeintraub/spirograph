param(
    [string]$Destination = [Environment]::GetFolderPath('DesktopDirectory'),
    [string]$IconFolder = (Join-Path $env:LOCALAPPDATA 'OrbitAndInkPortable')
)
$ErrorActionPreference = 'Stop'
$page = Get-Item -LiteralPath (Join-Path $PSScriptRoot 'index.html')
$icon = Get-Item -LiteralPath (Join-Path $PSScriptRoot 'shortcut-icon.ico')
$id = [Guid]::NewGuid().ToString('N').Substring(0, 10)
$localIcon = Join-Path $IconFolder "Orbit-$id.ico"
$shortcut = Join-Path $Destination "Orbit and Ink-$id.url"
New-Item -ItemType Directory -Path $IconFolder -Force | Out-Null
Copy-Item -LiteralPath $icon.FullName -Destination $localIcon
$url = ([Uri]$page.FullName).AbsoluteUri
[IO.File]::WriteAllLines($shortcut, @(
    '[InternetShortcut]'
    "URL=$url"
    "IconFile=$localIcon"
    'IconIndex=0'
), [Text.UTF8Encoding]::new($false))
Write-Output "Created $shortcut"
