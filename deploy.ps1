<#
.SYNOPSIS
  Publishes Subway Surfers: Neon Edition to GitHub Pages.

.DESCRIPTION
  Requires: git, GitHub CLI (gh) and a prior `gh auth login`.
  Creates (or reuses) a GitHub repository, pushes the project and enables Pages from `main` / root.

.EXAMPLE
  .\deploy.ps1
  .\deploy.ps1 -RepoName subway-surfers-neon -Visibility public
#>
[CmdletBinding()]
param(
  [string]$RepoName = 'subway-surfers-neon',
  [ValidateSet('public', 'private')]
  [string]$Visibility = 'public',
  [string]$CommitMessage = 'Deploy Subway Surfers: Neon Edition to GitHub Pages'
)

$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectDir

function Fail([string]$msg) {
  Write-Host ''
  Write-Host "ОШИБКА: $msg" -ForegroundColor Red
  exit 1
}

# Runs a command through cmd.exe with all output suppressed; returns $true on exit code 0.
# (Avoids Windows PowerShell 5.1 turning native stderr into a terminating error.)
function Test-Quiet([string]$CommandLine) {
  & cmd /c "$CommandLine >nul 2>nul"
  return ($LASTEXITCODE -eq 0)
}

# ---------- 1. Check tools ----------
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Fail 'Git не найден. Установите Git for Windows: https://git-scm.com/download/win' }
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { Fail 'GitHub CLI (gh) не найден. Установите: https://cli.github.com/ , затем выполните: gh auth login' }

if (-not (Test-Quiet 'gh auth status')) {
  Fail 'Вы не авторизованы в GitHub CLI. Выполните: gh auth login  (GitHub.com -> HTTPS -> Login with a web browser), затем повторите запуск.'
}

$login = (& gh api user --jq .login | Select-Object -First 1)
if ($login) { $login = $login.Trim() }
if (-not $login) { Fail 'Не удалось определить логин GitHub.' }
Write-Host "GitHub-пользователь: $login" -ForegroundColor Cyan

# ---------- 2. Local git repo ----------
if (-not (Test-Path (Join-Path $projectDir '.git'))) {
  Write-Host 'Инициализирую локальный репозиторий...'
  & git init -q -b main
  if ($LASTEXITCODE -ne 0) { & git init -q; & git symbolic-ref HEAD refs/heads/main }
}
$curBranch = (& git rev-parse --abbrev-ref HEAD)
if ($curBranch -and ($curBranch -ne 'main')) {
  Write-Host 'Переключаюсь на ветку main...'
  & git checkout -q -B main
}

# Local-only identity (does not touch global git config)
$userName = (& git config user.name)
if (-not $userName) { & git config user.name $login }
$userEmail = (& git config user.email)
if (-not $userEmail) { & git config user.email "$login@users.noreply.github.com" }

# ---------- 3. Commit ----------
& git add -A
$pending = & git status --porcelain
if ($pending) {
  & git commit -q -m $CommitMessage
  if ($LASTEXITCODE -ne 0) { Fail 'Не удалось создать коммит.' }
  Write-Host 'Изменения закоммичены.' -ForegroundColor Green
} else {
  Write-Host 'Незакоммиченных изменений нет.'
}

# ---------- 4. Remote repo ----------
$fullRepo = "$login/$RepoName"
$repoExists = Test-Quiet "gh repo view $fullRepo"

if (-not $repoExists) {
  Write-Host "Создаю репозиторий $fullRepo ($Visibility) и отправляю код..."
  & gh repo create $fullRepo "--$Visibility" --source . --remote origin --push --description 'Subway Surfers: Neon Edition - 3D endless runner with hoverboards, trails and leaderboard'
  if ($LASTEXITCODE -ne 0) { Fail 'Не удалось создать репозиторий или отправить код. Проверьте, что gh авторизован с правом создания репозиториев (scope repo).' }
  $originUrl = (& git remote get-url origin 2>$null)
  if (-not $originUrl) { & git remote add origin "https://github.com/$fullRepo.git" }
  & git push -q -u origin main
} else {
  Write-Host "Репозиторий $fullRepo уже существует, отправляю изменения..."
  $originUrl = (& git remote get-url origin 2>$null)
  if (-not $originUrl) {
    & git remote add origin "https://github.com/$fullRepo.git"
  } elseif ($originUrl -notmatch [regex]::Escape($fullRepo)) {
    & git remote set-url origin "https://github.com/$fullRepo.git"
  }
  & git push -q -u origin main
  if ($LASTEXITCODE -ne 0) {
    Fail 'Не удалось выполнить git push. Возможно, в удалённом репозитории есть другие коммиты — выполните "git pull --rebase origin main" и повторите запуск.'
  }
}

# ---------- 5. Enable GitHub Pages ----------
Write-Host 'Включаю GitHub Pages (ветка main, каталог /)...'
if (Test-Quiet "gh api repos/$fullRepo/pages") {
  Write-Host 'Pages уже включён.'
} else {
  $body = '{"source":{"branch":"main","path":"/"}}'
  $tmp = [System.IO.Path]::GetTempFileName()
  try {
    [System.IO.File]::WriteAllText($tmp, $body, (New-Object System.Text.UTF8Encoding($false)))
    & gh api -X POST "repos/$fullRepo/pages" --input $tmp | Out-Null
    $pagesOk = ($LASTEXITCODE -eq 0)
  } finally {
    Remove-Item $tmp -ErrorAction SilentlyContinue
  }
  if (-not $pagesOk) {
    Write-Host 'Не удалось включить Pages через API автоматически.' -ForegroundColor Yellow
    Write-Host "Откройте вручную: https://github.com/$fullRepo/settings/pages -> Source: Deploy from a branch -> main -> / (root) -> Save" -ForegroundColor Yellow
  }
}

$url = "https://$login.github.io/$RepoName/"
Write-Host ''
Write-Host 'Готово!' -ForegroundColor Green
Write-Host "Репозиторий: https://github.com/$fullRepo"
Write-Host "Сайт:        $url   (сборка может занять 1–3 минуты)"
Write-Host "Статус:      https://github.com/$fullRepo/deployments"
