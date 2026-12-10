# 退役登记（provenance/RETIREMENT-REGISTRY.json · unrunnableScripts）：本脚本已退役、**不可运行**，只作留档。
#   ① 性质：历史引导工具（bootstrap）——目标快照已存在时直接 throw，正常流程下不再重跑，全仓无调用点。
#   ② 不可运行的原因：三个源项目本体与归档 zip 均已删除（不留冷存副本，owner 2026-09-12 裁决），
#      本脚本必需的 -SourceRoot 已不存在；且根 AGENTS.md「迁移规则」禁止从任何外部副本／缓存／备份
#      解包回去当来源。
#   ③ 留档与依据：退役声明、实测判据与「不得删除」的理由（它是本快照唯一的再生路径说明书）见
#      provenance/RETIREMENT-REGISTRY.json 的 unrunnableScripts 段。
# 历史引导工具（bootstrap）：从外部检出生成 sources/vibe-coding-skills 快照。
# 三个源项目本体与归档 zip 均已删除（不留冷存副本，owner 2026-09-12 裁决），快照已存在时本脚本直接 throw，
# 正常流程下不再重跑。源目录**不可恢复**，也不得从任何外部副本／缓存／备份解包回去当来源
# （根 AGENTS.md「迁移规则」）；灾备重建的唯一依据是仓库内 sources/ 快照与 provenance/ 逐文件 sha256 登记。
param(
    [Parameter(Mandatory = $true)]
    [string]$TargetRoot,
    [Parameter(Mandatory = $true)]
    [string]$SourceRoot
)

$ErrorActionPreference = 'Stop'
$snapshotRoot = Join-Path $TargetRoot 'sources/vibe-coding-skills'
if (Test-Path -LiteralPath $snapshotRoot) {
    throw "Target snapshot already exists: $snapshotRoot"
}

New-Item -ItemType Directory -Path $snapshotRoot | Out-Null

$directoryPaths = @(
    'skills',
    'agents',
    'hooks',
    'codex-hooks',
    'feedback',
    'tools',
    'docs/legal',
    '.claude/feedback',
    '.claude/hooks'
)

$filePaths = @(
    'AGENTS.md',
    'README.md',
    'CLAUDE.md',
    'package.json',
    'settings.json',
    'codex-hooks.json',
    '.claude/CLAUDE.md',
    '.claude/settings.json'
)

foreach ($relativePath in $directoryPaths) {
    $sourcePath = Join-Path $SourceRoot $relativePath
    if (-not (Test-Path -LiteralPath $sourcePath -PathType Container)) {
        throw "Missing source directory: $sourcePath"
    }
    $destinationPath = Join-Path $snapshotRoot $relativePath
    $destinationParent = Split-Path -Parent $destinationPath
    New-Item -ItemType Directory -Force -Path $destinationParent | Out-Null
    Copy-Item -LiteralPath $sourcePath -Destination $destinationParent -Recurse
}

# 这两个文件属于旧的生成投影，不是源码；复制目录后必须显式剔除。
$generatedPaths = @(
    (Join-Path $snapshotRoot 'skills/ROUTING-MANIFEST.json')
)
foreach ($generatedPath in $generatedPaths) {
    if (Test-Path -LiteralPath $generatedPath -PathType Leaf) {
        Remove-Item -LiteralPath $generatedPath -Force
    }
}

foreach ($relativePath in $filePaths) {
    $sourcePath = Join-Path $SourceRoot $relativePath
    if (-not (Test-Path -LiteralPath $sourcePath -PathType Leaf)) {
        throw "Missing source file: $sourcePath"
    }
    $destinationPath = Join-Path $snapshotRoot $relativePath
    $destinationParent = Split-Path -Parent $destinationPath
    New-Item -ItemType Directory -Force -Path $destinationParent | Out-Null
    Copy-Item -LiteralPath $sourcePath -Destination $destinationPath
}

$hasGit = Test-Path -LiteralPath (Join-Path $SourceRoot '.git') -PathType Container
$revision = $null
$status = @()
if ($hasGit) {
    $revision = (& git -C $SourceRoot rev-parse HEAD 2>$null).Trim()
    $status = @(& git -C $SourceRoot status --short 2>$null)
}
$snapshotFiles = @(Get-ChildItem -LiteralPath $snapshotRoot -Recurse -File)
$record = [ordered]@{
    schema = 'feisheng-import-record/v1'
    source = 'vibe-coding-skills'
    sourceRoot = $SourceRoot
    sourceRevision = if ([string]::IsNullOrWhiteSpace($revision)) { $null } else { $revision }
    sourceWorkingTree = if (-not $hasGit) { 'not-a-git-checkout' } elseif ($status.Count -eq 0) { 'clean' } else { 'modified' }
    snapshotRoot = 'sources/vibe-coding-skills'
    snapshotFiles = $snapshotFiles.Count
    excluded = @('.agents', '.claude/skills', '.claude/agents', '.codex', 'MANIFEST.json', 'skills/ROUTING-MANIFEST.json')
    migration = 'source-snapshot-only; runtime-not-enabled'
    generatedAt = (Get-Date).ToUniversalTime().ToString('o')
}
$recordPath = Join-Path $TargetRoot 'provenance/VIBE-IMPORT.json'
$recordParent = Split-Path -Parent $recordPath
New-Item -ItemType Directory -Force -Path $recordParent | Out-Null
$record | ConvertTo-Json -Depth 8 | Set-Content -Encoding UTF8 -LiteralPath $recordPath
Write-Output "Imported Vibe source snapshot with $($snapshotFiles.Count) files."
