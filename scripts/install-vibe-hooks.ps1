[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$TargetRoot,

    [Parameter(Mandatory = $false)]
    [string]$RepositoryRoot = '',

    # 宿主适配面：claude(.claude/settings.json) / zcode(.zcode/config.json) / codex(.codex/hooks.json) / all
    [Parameter(Mandatory = $false)]
    [ValidateSet('claude', 'zcode', 'codex', 'all')]
    [string]$HostAdapter = 'claude',

    [Parameter(Mandatory = $false)]
    [switch]$Uninstall,

    [Parameter(Mandatory = $false)]
    [switch]$Force,

    [Parameter(Mandatory = $false)]
    [switch]$DryRun,

    [switch]$Check
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

# Vibe Hook 适配器安装/卸载（目标项目侧，多宿主）。
#
# 装什么：
#   <target>/.vibe-coding-skills/vibe-hooks/invoke-vibe-hook-adapter.ps1  自包含 runner 副本（记录 SHA）
#   <target>/.vibe-coding-skills/vibe-hooks/contract.json                 契约副本（记录 SHA）
#   <target>/.vibe-coding-skills/vibe-hooks/experience-recorder.mjs       经验台账记录器（记录 SHA；需 Node）
#   <target>/.vibe-coding-skills/vibe-hooks/install-manifest.json         安装清单（回滚与审计依据）
#   宿主注册（按 -HostAdapter 选择）：
#     claude → <target>/.claude/settings.json  SessionStart + UserPromptSubmit + Stop
#     zcode  → <target>/.zcode/config.json     hooks.events 同上三事件 + enabled:true（合并保留 mcp 等）
#     codex  → <target>/.codex/hooks.json      SessionStart + UserPromptSubmit（capture-only 语义）
#
# 不碰什么：
#   - 目标项目其它任何文件；.claude/feedback/（经验数据）与经验治理台账在卸载时保留
#   - 绝不把本仓库目录作为安装目标（防止把钩子装回统一包自己）
#
# 回滚：
#   -Uninstall：移除三宿主注册项 + 删除已核实的安装副本与空目录；经验索引与台账（用户数据）保留
#   -DryRun：只输出将执行的动作
#   -Check：只读核对宿主配置、清单及安装副本；宿主加载和新会话触发仍需实测

if ($Check -and ($Uninstall -or $DryRun -or $Force)) { throw '-Check 仅供只读检查，请单独使用。' }

if (-not $RepositoryRoot) {
    # PS 5.1 的 param 默认值里 $PSScriptRoot 为空（CmdletBinding 高级脚本已知限制），进脚本体后再解析
    $RepositoryRoot = Split-Path -Parent $PSScriptRoot
}

function Get-ContainedPath {
    param(
        [Parameter(Mandatory = $true)][string]$Root,
        [Parameter(Mandatory = $true)][string]$RelativePath
    )
    $rootFull = [System.IO.Path]::GetFullPath($Root).TrimEnd([char[]]@('\', '/'))
    $candidate = [System.IO.Path]::GetFullPath((Join-Path -Path $rootFull -ChildPath $RelativePath))
    if (-not $candidate.StartsWith($rootFull + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "路径越过根目录: $RelativePath"
    }
    return $candidate
}

$repoRoot = [System.IO.Path]::GetFullPath($RepositoryRoot)
$targetFull = [System.IO.Path]::GetFullPath($TargetRoot)
if ($targetFull -ne [System.IO.Path]::GetPathRoot($targetFull)) { $targetFull = $targetFull.TrimEnd('\', '/') }
if (-not (Test-Path -LiteralPath $targetFull -PathType Container)) { throw "TargetRoot 不存在: $targetFull" }
if (-not (Test-Path -LiteralPath (Join-Path $targetFull '.git'))) { throw "TargetRoot 不是 Git 仓库根（refusing 安装到非项目目录）: $targetFull" }

# 防呆：不把钩子装进统一包自己
if ($targetFull.TrimEnd('\', '/') -eq $repoRoot.TrimEnd('\', '/')) {
    throw '拒绝把 Vibe Hook 适配器安装到 vibe-coding-skills 仓库自身。'
}

$sourceRunner = Get-ContainedPath -Root $repoRoot -RelativePath 'scripts/invoke-vibe-hook-adapter.ps1'
$sourceContract = Get-ContainedPath -Root $repoRoot -RelativePath 'adapters/vibe-hooks/contract.json'
$sourceRecorder = Get-ContainedPath -Root $repoRoot -RelativePath 'adapters/vibe-hooks/experience-recorder.mjs'
$contract = Get-Content -Raw -Encoding UTF8 -LiteralPath $sourceContract | ConvertFrom-Json
$enabledStatuses = @('enabled-experience-sedimentation-v1', 'enabled-experience-auto-record-v1', 'enabled-experience-autonomous-v1', 'enabled-experience-hard-gate-v1')
if ($enabledStatuses -notcontains [string]$contract.status) { throw "契约状态 '$($contract.status)' 不是启用态，拒绝安装。" }

# 注册事件面从契约派生（单一事实源）：契约 enabled 集合与 runner 支持面漂移时显式失败
$contractEnabledEvents = @(@($contract.events.PSObject.Properties) |
    Where-Object { [bool]$_.Value.enabled } | ForEach-Object { [string]$_.Name })
$runnerSupportedEvents = @('SessionStart', 'UserPromptSubmit', 'Stop')
$contractEnabledKey = @($contractEnabledEvents | Sort-Object) -join ','
$runnerSupportedKey = @($runnerSupportedEvents | Sort-Object) -join ','
if ($contractEnabledKey -cne $runnerSupportedKey) {
    throw ("契约启用事件集（" + ($contractEnabledEvents -join ', ') + "）与 runner 支持面（" + ($runnerSupportedEvents -join ', ') + "）不一致，拒绝安装。")
}

function Test-HasProperty {
    param($Object, [Parameter(Mandatory = $true)][string]$Name)
    if ($null -eq $Object) { return $false }
    return ($null -ne $Object.PSObject.Properties[$Name])
}

function Get-Sha256 {
    param([Parameter(Mandatory = $true)][string]$Path)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $bytes = [System.IO.File]::ReadAllBytes($Path)
        return [System.BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '').ToLowerInvariant()
    } finally { $sha.Dispose() }
}

function Write-JsonAtomic {
    param(
        [Parameter(Mandatory = $true)][string]$Path,
        [Parameter(Mandatory = $true)]$Value
    )
    $parent = Split-Path -Parent $Path
    if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    $tmp = $Path + '.' + [guid]::NewGuid().ToString('N') + '.tmp'
    [System.IO.File]::WriteAllText($tmp, ($Value | ConvertTo-Json -Depth 100 -WarningAction Stop), $utf8)
    Move-Item -LiteralPath $tmp -Destination $Path -Force
}

$installDir = Get-ContainedPath -Root $targetFull -RelativePath '.vibe-coding-skills/vibe-hooks'
$stateDir = Get-ContainedPath -Root $targetFull -RelativePath '.vibe-coding-skills/vibe-hook-state'
$targetRunner = Join-Path $installDir 'invoke-vibe-hook-adapter.ps1'
$targetContract = Join-Path $installDir 'contract.json'
$targetRecorder = Join-Path $installDir 'experience-recorder.mjs'
$manifestPath = Join-Path $installDir 'install-manifest.json'
$ignorePath = Join-Path $installDir '.gitignore'
$copies = @($targetRunner, $targetContract, $targetRecorder, $manifestPath)
# 仅忽略本机安装副本和本规则自身；绝不改写项目根的排除规则或索引。
$ignoreText = "/.gitignore`n" + (($copies | ForEach-Object { '/' + [IO.Path]::GetFileName($_) }) -join "`n") + "`n"
$claudeSettingsPath = Join-Path $targetFull '.claude/settings.json'
$zcodeConfigPath = Join-Path $targetFull '.zcode/config.json'
$codexHooksPath = Join-Path $targetFull '.codex/hooks.json'

# 与运行器的路径守卫一致，额外核对目标根与会被覆盖的硬链接文件。
function Assert-TargetPath {
    param([string]$Path)
    $cursor = $Path
    while ($cursor -and $cursor.Length -ge $targetFull.Length) {
        $item = Get-Item -LiteralPath $cursor -Force -ErrorAction Ignore
        if ($null -ne $item -and ($item.LinkType -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint))) {
            throw "目标路径含链接，拒绝读写: $cursor"
        }
        if ($cursor -eq $targetFull) { break }
        $cursor = Split-Path -Parent $cursor
    }
}

foreach ($path in $copies + @($ignorePath, $stateDir)) {
    Assert-TargetPath $path
}

$hasIgnore = Test-Path -LiteralPath $ignorePath -PathType Leaf
$ownIgnore = $hasIgnore -and ([IO.File]::ReadAllText($ignorePath).Replace("`r`n", "`n") -ceq $ignoreText)
if ($hasIgnore -and -not $ownIgnore -and -not ($Check -or $Uninstall)) {
    throw '安装目录有自定义 .gitignore，请先核对项目排除约定。'
}

$pathByHost = [ordered]@{ claude = $claudeSettingsPath; zcode = $zcodeConfigPath; codex = $codexHooksPath }
# 保持原回执的 hosts 类型：单个宿主为字符串，全部为数组。
$selectedHosts = $pathByHost.Keys | Where-Object { $Uninstall -or $HostAdapter -eq 'all' -or $HostAdapter -eq $_ }
$eventsByHost = [ordered]@{}
$expectedByHost = [ordered]@{}
foreach ($hostName in $pathByHost.Keys) {
    # Codex 沿用仅采集策略。事件键与协议 PascalCase 一致，旧下划线键只供迁移。
    $expectedByHost[$hostName] = @($contractEnabledEvents | Where-Object { $hostName -ne 'codex' -or $_ -ne 'Stop' })
    if ($selectedHosts -contains $hostName) { $eventsByHost[$hostName] = $expectedByHost[$hostName] }
}
$registeredEvents = @($eventsByHost.Values | ForEach-Object { $_ } | Select-Object -Unique)

$hookCommandBase = 'powershell -NoProfile -ExecutionPolicy Bypass -File "' + $targetRunner + '" -Mode Invoke -RepositoryRoot "' + $installDir + '" -TargetRoot "' + $targetFull + '" -Event {EVENT}'
$legacyDir = Join-Path $targetFull '.feisheng/vibe-hooks'
$commandByEvent = @{}
$ownedCommands = @()
foreach ($eventName in $contractEnabledEvents) {
    $commandByEvent[$eventName] = $hookCommandBase.Replace('{EVENT}', $eventName)
    # 按安装器完整命令匹配，避免误删只引用了脚本路径的用户命令。
    $command = $commandByEvent[$eventName]
    $withSeparator = $command.Replace('" -Event ', [System.IO.Path]::DirectorySeparatorChar.ToString() + '" -Event ')
    foreach ($variant in @($command, $withSeparator)) {
        $ownedCommands += $variant
        $ownedCommands += $variant.Replace($installDir, $legacyDir)
    }
}

function Get-EventTimeout {
    param([Parameter(Mandatory = $true)][string]$EventName)
    $timeout = [int]$contract.events.$EventName.timeoutSeconds
    if ($timeout -le 0) { $timeout = 10 }
    return $timeout
}

function Get-JsonFile {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return [pscustomobject]@{} }
    # 配置中的时间戳是用户原始文本；新版 PowerShell 可显式关闭日期转换。
    $options = @{}
    if ((Get-Command ConvertFrom-Json).Parameters.ContainsKey('DateKind')) { $options.DateKind = 'String' }
    try {
        $raw = Get-Content -Raw -Encoding UTF8 -LiteralPath $Path
        if ($raw -notmatch '^\s*\{') { throw '需要 JSON 对象' }
        return $raw | ConvertFrom-Json @options
    } catch { throw "配置文件无法解析为 JSON 对象: $Path" }
}

function Get-ConfigObject {
    param($Parent, [string]$Name)
    if (-not (Test-HasProperty $Parent $Name)) {
        $Parent | Add-Member -MemberType NoteProperty -Name $Name -Value ([pscustomobject]@{})
    }
    if ($Parent.PSObject.Properties[$Name].Name -cne $Name -or $Parent.$Name -isnot [pscustomobject]) {
        throw "宿主配置的 $Name 应为同名 JSON 对象。"
    }
    return $Parent.$Name
}

function New-HostPlan {
    param([string]$HostName)
    Assert-TargetPath $pathByHost[$HostName]
    $settings = Get-JsonFile $pathByHost[$HostName]
    $hooks = Get-ConfigObject $settings 'hooks'
    $missing = @()
    if ($HostName -eq 'claude' -and (Test-HasProperty $settings 'disableAllHooks') -and
        ($settings.disableAllHooks -isnot [bool] -or $settings.disableAllHooks)) {
        $missing += 'disableAllHooks'
    }
    if ($HostName -eq 'zcode') {
        if (-not (Test-HasProperty $hooks 'enabled') -or $hooks.enabled -isnot [bool] -or -not $hooks.enabled) {
            $missing += 'enabled'
        }
        if (-not $Uninstall) { $hooks | Add-Member -NotePropertyName enabled -NotePropertyValue $true -Force }
        $hooks = Get-ConfigObject $hooks 'events'
    }

    $hasOwned = $false
    $keys = $expectedByHost[$HostName]
    if ($HostName -eq 'codex') { $keys += @('session_start', 'user_prompt_submit') }
    foreach ($key in $keys) {
        $kept = @()
        $owned = 0
        $valid = 0
        $timeout = 0
        if ($expectedByHost[$HostName] -ccontains $key) { $timeout = Get-EventTimeout $key }
        if (Test-HasProperty $hooks $key) {
            if ($hooks.PSObject.Properties[$key].Name -cne $key -or $hooks.$key -isnot [array]) {
                throw "宿主配置的 $key 应为同名事件数组。"
            }
            foreach ($group in $hooks.$key) {
                if (-not (Test-HasProperty $group 'hooks') -or $group.hooks -isnot [array]) {
                    $kept += ,$group
                    continue
                }
                $other = @()
                foreach ($entry in $group.hooks) {
                    if (-not (Test-HasProperty $entry 'command') -or $entry.command -isnot [string] -or
                        $ownedCommands -cnotcontains $entry.command -or -not (Test-HasProperty $entry 'type') -or $entry.type -cne 'command') {
                        $other += ,$entry
                        continue
                    }
                    $owned++
                    $hasOwned = $true
                    $matcherOK = if ($key -ceq 'SessionStart') {
                        (Test-HasProperty $group 'matcher') -and $group.matcher -ceq 'startup|resume'
                    } else { -not (Test-HasProperty $group 'matcher') }
                    if ($matcherOK -and $entry.command -ceq $commandByEvent[$key] -and
                        (Test-HasProperty $entry 'timeout') -and ($entry.timeout -is [int] -or $entry.timeout -is [long]) -and
                        $entry.timeout -eq $timeout) { $valid++ }
                }
                # 同组用户项和未知字段按原样保留，只有清空的自有组才删除。
                if ($other.Count -eq $group.hooks.Count) { $kept += ,$group }
                elseif ($other.Count) { $group.hooks = $other; $kept += ,$group }
            }
        }
        if ($timeout -gt 0 -and -not $Uninstall) {
            if ($owned -ne 1 -or $valid -ne 1) { $missing += $key }
            $entry = [pscustomobject]@{ type = 'command'; command = $commandByEvent[$key]; timeout = $timeout }
            $group = [pscustomobject]@{ hooks = @($entry) }
            if ($key -ceq 'SessionStart') { $group | Add-Member -NotePropertyName matcher -NotePropertyValue 'startup|resume' }
            $kept += $group
        } elseif ($owned -gt 0) { $missing += $key }
        else { continue }
        if ($kept.Count) { $hooks | Add-Member -NotePropertyName $key -NotePropertyValue $kept -Force }
        else { $hooks.PSObject.Properties.Remove($key) }
    }
    return [pscustomobject]@{ settings = $settings; hasOwned = $hasOwned; missing = $missing }
}

# 先解析全部选中配置，任何一份不可读时都在写入前停止。
$plans = @{}
foreach ($hostName in $selectedHosts) { $plans[$hostName] = New-HostPlan $hostName }

$runnerSha = Get-Sha256 -Path $sourceRunner
$contractSha = Get-Sha256 -Path $sourceContract
$recorderSha = Get-Sha256 -Path $sourceRecorder

$files = @(
    [ordered]@{ path = '.vibe-coding-skills/vibe-hooks/invoke-vibe-hook-adapter.ps1'; sha256 = $runnerSha }
    [ordered]@{ path = '.vibe-coding-skills/vibe-hooks/contract.json'; sha256 = $contractSha }
    [ordered]@{ path = '.vibe-coding-skills/vibe-hooks/experience-recorder.mjs'; sha256 = $recorderSha }
)

function Test-InstallManifest {
    param($Manifest, [switch]$AllowPrevious)
    if (-not (Test-HasProperty $Manifest 'schema') -or $Manifest.schema -cne 'feisheng-vibe-hook-install/v1' -or
        -not (Test-HasProperty $Manifest 'targetRoot') -or $Manifest.targetRoot -ne $targetFull -or
        -not (Test-HasProperty $Manifest 'files') -or $Manifest.files -isnot [array] -or
        $Manifest.files.Count -ne $files.Count) { return $false }
    foreach ($file in $files) {
        $record = @($Manifest.files | Where-Object {
            (Test-HasProperty $_ 'path') -and $_.path -ceq $file.path -and
            (Test-HasProperty $_ 'sha256') -and $_.sha256 -is [string] -and $_.sha256 -cmatch '^[0-9a-f]{64}$' -and
            ($AllowPrevious -or $_.sha256 -ceq $file.sha256)
        })
        if ($record.Count -ne 1) { return $false }
    }
    return $true
}

# 旧版升级只信任本项目清单里登记的固定文件；未经确认的同名内容拒绝覆盖，卸载时保留。
try { $installed = Get-JsonFile $manifestPath }
catch { $installed = $null }
$ownManifest = Test-InstallManifest $installed -AllowPrevious
$ownedCopies = @()
if ($ownManifest) { $ownedCopies += $manifestPath }
foreach ($file in $files) {
    $path = Join-Path $targetFull $file.path
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { continue }
    $actual = Get-Sha256 $path
    if ($actual -ceq $file.sha256 -or ($ownManifest -and
        ($installed.files | Where-Object { $_.path -ceq $file.path -and $_.sha256 -ceq $actual }))) {
        $ownedCopies += $path
    }
}
$preservedCopies = @($copies | Where-Object { (Test-Path -LiteralPath $_) -and $ownedCopies -notcontains $_ })
if ($preservedCopies.Count -and -not ($Check -or $Uninstall)) {
    throw ('安装目录含同名或已修改的文件，请先核对：' + ($preservedCopies -join '、'))
}

if ($Uninstall) {
    if (-not (Test-Path -LiteralPath $installDir -PathType Container) -and
        -not (Test-Path -LiteralPath $claudeSettingsPath) -and
        -not (Test-Path -LiteralPath $zcodeConfigPath) -and
        -not (Test-Path -LiteralPath $codexHooksPath)) {
        [pscustomobject]@{ status = 'SKIPPED'; reason = 'not-installed'; target = $targetFull } | ConvertTo-Json -Compress
        exit 0
    }
    if ($DryRun) { [pscustomobject]@{ status = 'DRY-RUN-UNINSTALL'; target = $targetFull } | ConvertTo-Json -Compress; exit 0 }
    # 1) 三宿主清注册（安装目录被手删也要清，防残留死钩子）
    foreach ($hostName in $selectedHosts) {
        if ($plans[$hostName].hasOwned) { Write-JsonAtomic $pathByHost[$hostName] $plans[$hostName].settings }
    }
    # 2) 删除已核实的安装副本与空目录（保留 .claude/feedback/ 与经验治理台账）
    foreach ($path in $ownedCopies) {
        if (Test-Path -LiteralPath $path -PathType Leaf) { Remove-Item -LiteralPath $path -Force }
    }
    if ($ownIgnore) { Remove-Item -LiteralPath $ignorePath -Force }
    # 状态记录没有安装指纹，仅清理空目录，不递归删除未核实内容。
    foreach ($dir in @($installDir, $stateDir)) {
        if ((Test-Path -LiteralPath $dir -PathType Container) -and @(Get-ChildItem -LiteralPath $dir -Force).Count -eq 0) {
            [IO.Directory]::Delete($dir)
        }
    }
    [pscustomobject]@{
        status = 'UNINSTALLED'; target = $targetFull; preservedCopies = $preservedCopies
        preserved = '.claude/feedback/ + 经验治理台账'
        stateRetained = (Test-Path -LiteralPath $stateDir)
    } | ConvertTo-Json -Compress
    exit 0
}

# recorder 需要 Node 运行时（三大宿主均自带 Node；目标机缺失时显式失败而非半装）
$nodeCheck = & node --version 2>$null
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($nodeCheck)) {
    throw 'experience-recorder 需要 Node 运行时（node 不在 PATH）。请安装 Node 后重试。'
}

if ($Check) {
    $missingFiles = @()
    if (-not $ownIgnore) { $missingFiles += '.vibe-coding-skills/vibe-hooks/.gitignore' }
    $copyPaths = @($files | ForEach-Object { $_.path }) + @('.vibe-coding-skills/vibe-hooks/install-manifest.json', '.vibe-coding-skills/vibe-hooks/.gitignore')
    $trackedCopies = @(& git -C $targetFull ls-files -- @copyPaths)
    if ($LASTEXITCODE -ne 0) { throw '无法核实项目安装副本是否已被跟踪。' }
    foreach ($file in $files) {
        $path = Join-Path $targetFull $file.path
        if (-not (Test-Path -LiteralPath $path -PathType Leaf) -or (Get-Sha256 $path) -ne $file.sha256) {
            $missingFiles += $file.path
        }
    }
    $manifestOK = Test-InstallManifest $installed
    $missingByHost = [ordered]@{}
    $ready = $missingFiles.Count -eq 0 -and $trackedCopies.Count -eq 0
    foreach ($hostName in $selectedHosts) {
        $missing = $plans[$hostName].missing
        if (-not $manifestOK -or -not (Test-HasProperty $installed 'hosts') -or
            @($installed.hosts) -cnotcontains $hostName -or -not (Test-HasProperty $installed 'eventsByHost') -or
            -not (Test-HasProperty $installed.eventsByHost $hostName) -or
            ($installed.eventsByHost.$hostName -join ',') -cne ($eventsByHost[$hostName] -join ',')) {
            $missing += 'install-manifest.json'
        }
        $missingByHost[$hostName] = $missing
        if ($missing.Count) { $ready = $false }
    }
    [pscustomobject]@{
        status = if ($ready) { 'READY' } else { 'MISSING' }
        target = $targetFull; hosts = $selectedHosts
        missingByHost = $missingByHost; missingFiles = $missingFiles; trackedCopies = $trackedCopies
        eventsByHost = $eventsByHost; hostLoaded = 'UNVERIFIED'; freshSession = 'UNVERIFIED'
    } | ConvertTo-Json -Depth 8 -Compress
    exit 0
}

if (-not $Force) {
    foreach ($hostName in $selectedHosts) {
        if ($plans[$hostName].hasOwned) { throw "目标项目已注册本适配器: 请用 -Force 重装或先 -Uninstall" }
    }
    if (Test-Path -LiteralPath $installDir -PathType Container) { throw "安装目录已存在（未加 -Force）: $installDir" }
}

# 清单覆盖整个项目。补装时只纳入配置仍完整的其它宿主，不改写它们的设置。
$manifestEvents = [ordered]@{}
foreach ($hostName in $pathByHost.Keys) {
    if ($selectedHosts -contains $hostName) {
        $manifestEvents[$hostName] = $expectedByHost[$hostName]
    } elseif ($Force) {
        $prior = New-HostPlan $hostName
        if ($prior.missing.Count -eq 0) { $manifestEvents[$hostName] = $expectedByHost[$hostName] }
    }
}

if ($DryRun) {
    [pscustomobject]@{
        status = 'DRY-RUN'; target = $targetFull; hosts = $selectedHosts
        wouldInstall = @('.vibe-coding-skills/vibe-hooks/invoke-vibe-hook-adapter.ps1', '.vibe-coding-skills/vibe-hooks/contract.json', '.vibe-coding-skills/vibe-hooks/experience-recorder.mjs', '.vibe-coding-skills/vibe-hooks/install-manifest.json', '.vibe-coding-skills/vibe-hooks/.gitignore')
        wouldRegister = $registeredEvents
        eventsByHost = $eventsByHost; hostLoaded = 'UNVERIFIED'; freshSession = 'UNVERIFIED'
        runnerSha256 = $runnerSha; contractSha256 = $contractSha; recorderSha256 = $recorderSha
    } | ConvertTo-Json -Depth 8 -Compress
    exit 0
}

# 1) 拷贝 runner + 契约 + recorder
New-Item -ItemType Directory -Force -Path $installDir | Out-Null
if (-not $hasIgnore) {
    $stream = [IO.File]::Open($ignorePath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
    try {
        $bytes = [Text.Encoding]::UTF8.GetBytes($ignoreText)
        $stream.Write($bytes, 0, $bytes.Length)
    } finally { $stream.Dispose() }
}
Copy-Item -LiteralPath $sourceRunner -Destination $targetRunner -Force
Copy-Item -LiteralPath $sourceContract -Destination $targetContract -Force
Copy-Item -LiteralPath $sourceRecorder -Destination $targetRecorder -Force
if ((Get-Sha256 -Path $targetRunner) -ne $runnerSha) { throw 'runner 副本 SHA 不一致' }
if ((Get-Sha256 -Path $targetContract) -ne $contractSha) { throw 'contract 副本 SHA 不一致' }
if ((Get-Sha256 -Path $targetRecorder) -ne $recorderSha) { throw 'recorder 副本 SHA 不一致' }

# 2) 各宿主注册（合并写入，不动宿主文件其它键）
foreach ($hostName in $selectedHosts) {
    Write-JsonAtomic $pathByHost[$hostName] $plans[$hostName].settings
}

# 3) 安装清单（回滚与审计依据）
$manifest = [ordered]@{
    schema = 'feisheng-vibe-hook-install/v1'
    installedAt = (Get-Date).ToUniversalTime().ToString('o')
    targetRoot = $targetFull
    hosts = $manifestEvents.Keys | ForEach-Object { $_ }
    events = @($manifestEvents.Values | ForEach-Object { $_ } | Select-Object -Unique)
    eventsByHost = $manifestEvents; hostLoaded = 'UNVERIFIED'; freshSession = 'UNVERIFIED'
    files = $files
    writeWhitelist = @($contract.writeWhitelist)
    rollback = 'scripts/install-vibe-hooks.ps1 -TargetRoot <target> -Uninstall'
}
Write-JsonAtomic $manifestPath $manifest

[pscustomobject]@{
    status = 'INSTALLED'; target = $targetFull; hosts = $selectedHosts
    events = $registeredEvents
    eventsByHost = $eventsByHost; hostLoaded = 'UNVERIFIED'; freshSession = 'UNVERIFIED'
    runnerSha256 = $runnerSha; contractSha256 = $contractSha; recorderSha256 = $recorderSha
    settingsPaths = @($selectedHosts | ForEach-Object { $pathByHost[$_] })
    feedbackIndex = '.claude/feedback/FEEDBACK-INDEX.md（经验数据，卸载时保留）'
    rollback = $manifest.rollback
} | ConvertTo-Json -Depth 8 -Compress
