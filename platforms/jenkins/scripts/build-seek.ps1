param(
  [string]$Frontend = "origin/dev",
  [string]$Backend = "origin/v3",
  [switch]$FrontendOnly,
  [switch]$BackendOnly,
  [switch]$NoWait,
  [switch]$DryRun,
  [string]$PkgMode,
  [string]$BuildTag,
  [string]$Arch,
  [string]$FrontendPkg,
  [string]$ShareFrontendPkg,
  [string]$Username = $env:JENKINS_USERNAME,
  [string]$Password = $env:JENKINS_PASSWORD,
  [string]$CredentialsConfig,
  [switch]$Yes,
  [switch]$Advanced,
  [switch]$Json
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Resolve-Path (Join-Path $scriptDir "../../..")
$nodeScript = Join-Path $scriptDir "build-seek.js"

if ([string]::IsNullOrWhiteSpace($CredentialsConfig)) {
  $CredentialsConfig = Join-Path $rootDir "configs/jenkins-credentials.local.json"
}

if ($FrontendOnly -and $BackendOnly) {
  throw "Cannot use -FrontendOnly and -BackendOnly together."
}

function Read-WithDefault {
  param(
    [string]$Prompt,
    [string]$Default
  )

  $answer = Read-Host "$Prompt [$Default]"
  if ([string]::IsNullOrWhiteSpace($answer)) {
    return $Default
  }
  return $answer.Trim()
}

function Read-TwoOptionChoice {
  param(
    [string]$Prompt,
    [string]$First,
    [string]$Second,
    [string]$Current
  )

  $default = if ($Current -eq $Second) { "2" } else { "1" }
  while ($true) {
    $answer = Read-WithDefault "$Prompt (1=$First, 2=$Second)" $default
    switch ($answer.ToLowerInvariant()) {
      "1" { return $First }
      { $_ -eq $First.ToLowerInvariant() } { return $First }
      "2" { return $Second }
      { $_ -eq $Second.ToLowerInvariant() } { return $Second }
      default { Write-Host "Invalid choice. Enter 1 or 2." -ForegroundColor Yellow }
    }
  }
}

function Normalize-Branch {
  param([string]$Branch)

  if ([string]::IsNullOrWhiteSpace($Branch)) {
    return $Branch
  }

  $trimmed = $Branch.Trim()
  foreach ($part in ($trimmed -split '\s+')) {
    if ($part.StartsWith("origin/")) {
      return $part
    }
  }

  if ($trimmed -match '^\d+\.\d+(\.\d+)*$') {
    return "v$trimmed"
  }

  if ($trimmed -match '^v\d+\.\d+(\.\d+)*$') {
    return $trimmed
  }

  if ($trimmed.Contains("/") -and -not $trimmed.StartsWith("origin/")) {
    return "origin/$trimmed"
  }

  if ($trimmed -match '^[\w.-]+$' -and -not $trimmed.StartsWith("origin/")) {
    return "origin/$trimmed"
  }

  return $trimmed
}

if (-not $Yes) {
  Write-Host ""
  Write-Host "Seek Jenkins build parameters"
  Write-Host "Tip: enter dev/main/patch/v4 or origin/dev/origin/main/origin/patch/v4. Press Enter to use the value in brackets. Type skip for a branch to skip that side."

  if (-not $BackendOnly) {
    $Frontend = Read-WithDefault "Frontend branch" $Frontend
    if ($Frontend -eq "skip") {
      $FrontendOnly = $false
      $BackendOnly = $true
    }
  }

  if (-not $FrontendOnly) {
    $Backend = Read-WithDefault "Backend branch" $Backend
    if ($Backend -eq "skip") {
      $BackendOnly = $false
      $FrontendOnly = $true
    }
  }

  if (-not $FrontendOnly) {
    $BuildTag = Read-TwoOptionChoice "Backend buildTag" "Mainland" "International" $BuildTag
    $Arch = Read-TwoOptionChoice "Backend ARCH" "x86" "arm" $Arch
  }

  if ($Advanced -and -not $FrontendOnly) {
    $PkgMode = Read-WithDefault "Backend pkgmode" $(if ([string]::IsNullOrWhiteSpace($PkgMode)) { "dev" } else { $PkgMode })
    $FrontendPkg = Read-WithDefault "Backend frontendpkg" $(if ([string]::IsNullOrWhiteSpace($FrontendPkg)) { "v1.0.5" } else { $FrontendPkg })
    $ShareFrontendPkg = Read-WithDefault "Backend sharefrontendpkg" $(if ([string]::IsNullOrWhiteSpace($ShareFrontendPkg)) { "share_static_dev.tgz" } else { $ShareFrontendPkg })
  }

  $waitDefault = if ($NoWait) { "n" } else { "Y" }
  $waitAnswer = Read-WithDefault "Wait for Jenkins result? Y/n" $waitDefault
  $NoWait = $waitAnswer -match '^(n|no|N|NO)$'
}

$Frontend = Normalize-Branch $Frontend
$Backend = Normalize-Branch $Backend

if (-not $FrontendOnly -and -not $BackendOnly -and [string]::IsNullOrWhiteSpace($Frontend) -and [string]::IsNullOrWhiteSpace($Backend)) {
  throw "Nothing to build."
}

if (Test-Path $CredentialsConfig) {
  $credentialData = Get-Content $CredentialsConfig -Raw | ConvertFrom-Json
  if ([string]::IsNullOrWhiteSpace($Username) -and -not [string]::IsNullOrWhiteSpace($credentialData.username)) {
    $Username = $credentialData.username
  }
  if ([string]::IsNullOrWhiteSpace($Password) -and -not [string]::IsNullOrWhiteSpace($credentialData.password)) {
    $Password = $credentialData.password
  }
}

if ([string]::IsNullOrWhiteSpace($Username)) {
  $inputUser = Read-Host "Jenkins username [admin]"
  if ([string]::IsNullOrWhiteSpace($inputUser)) {
    $Username = "admin"
  } else {
    $Username = $inputUser
  }
}

if ([string]::IsNullOrWhiteSpace($Password)) {
  $securePassword = Read-Host "Jenkins password" -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  try {
    $Password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

if ([string]::IsNullOrWhiteSpace($Password)) {
  throw "Jenkins password cannot be empty."
}

if (-not $Yes) {
  Write-Host ""
  Write-Host "Ready to trigger Jenkins:"
  if ($BackendOnly) {
    Write-Host "  Frontend: skipped"
  } else {
    Write-Host "  Frontend: seek-web $Frontend"
  }
  if ($FrontendOnly) {
    Write-Host "  Backend:  skipped"
  } else {
    Write-Host "  Backend:  trim-seek $Backend"
    if ($Advanced -or -not [string]::IsNullOrWhiteSpace($PkgMode) -or -not [string]::IsNullOrWhiteSpace($BuildTag) -or -not [string]::IsNullOrWhiteSpace($Arch) -or -not [string]::IsNullOrWhiteSpace($FrontendPkg) -or -not [string]::IsNullOrWhiteSpace($ShareFrontendPkg)) {
      Write-Host "            pkgmode=$PkgMode buildTag=$BuildTag ARCH=$Arch frontendpkg=$FrontendPkg sharefrontendpkg=$ShareFrontendPkg"
    } else {
      Write-Host "            package params: config defaults"
    }
  }
  Write-Host "  Wait:     $(-not $NoWait)"
  $confirm = Read-WithDefault "Continue? Y/n" "Y"
  if ($confirm -match '^(n|no|N|NO)$') {
    Write-Host "Canceled."
    exit 0
  }
}

$argsList = @($nodeScript)

if ($FrontendOnly) {
  $argsList += @("--frontend-only", "--frontend-branch", $Frontend)
} elseif ($BackendOnly) {
  $argsList += @("--backend-only", "--backend-branch", $Backend)
} else {
  $argsList += @("--frontend-branch", $Frontend, "--backend-branch", $Backend)
}

if (-not $NoWait) {
  $argsList += "--wait"
}

if ($DryRun) {
  $argsList += "--dry-run"
}

if ($Json) {
  $argsList += "--json"
}

if (-not [string]::IsNullOrWhiteSpace($PkgMode)) {
  $argsList += @("--pkgmode", $PkgMode)
}

if (-not [string]::IsNullOrWhiteSpace($BuildTag)) {
  $argsList += @("--build-tag", $BuildTag)
}

if (-not [string]::IsNullOrWhiteSpace($Arch)) {
  $argsList += @("--arch", $Arch)
}

if (-not [string]::IsNullOrWhiteSpace($FrontendPkg)) {
  $argsList += @("--frontendpkg", $FrontendPkg)
}

if (-not [string]::IsNullOrWhiteSpace($ShareFrontendPkg)) {
  $argsList += @("--sharefrontendpkg", $ShareFrontendPkg)
}

Push-Location $rootDir
try {
  $oldUsername = $env:JENKINS_USERNAME
  $oldPassword = $env:JENKINS_PASSWORD
  $env:JENKINS_USERNAME = $Username
  $env:JENKINS_PASSWORD = $Password
  node @argsList
} finally {
  if ($null -eq $oldUsername) {
    Remove-Item Env:JENKINS_USERNAME -ErrorAction SilentlyContinue
  } else {
    $env:JENKINS_USERNAME = $oldUsername
  }
  if ($null -eq $oldPassword) {
    Remove-Item Env:JENKINS_PASSWORD -ErrorAction SilentlyContinue
  } else {
    $env:JENKINS_PASSWORD = $oldPassword
  }
  Pop-Location
}
