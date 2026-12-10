# Oh My Pi projection: same approved capability files, explicit host-owned overlays only.
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Build', 'Validate')]
    [string]$Mode,
    [Parameter(Mandatory = $true)]
    [string]$RepositoryRoot,
    [Parameter(Mandatory = $true)]
    [string]$OutputRoot
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'runtime-projection-guard.ps1')
try {
    $result = Invoke-RuntimeProjection `
        -Mode $Mode -RepositoryRoot $RepositoryRoot -OutputRoot $OutputRoot `
        -ManifestName 'omp-projection-manifest.json' `
        -ManifestSchema 'feisheng-omp-runtime-projection/v1' `
        -ResultSchema 'feisheng-omp-runtime-projection-result/v1' `
        -HostLabel 'omp' -OverlayTargetName 'omp' `
        -HostAdapter ([ordered]@{
            skillName = 'vibe-coding-skills-omp'
            executionOwner = 'references/omp-execution.md'
            overlayContract = 'packaging/runtime-projection.json hosts.omp.overlayFiles'
            freshSessionSmoke = 'UNVERIFIED'
        })
    $result | ConvertTo-Json -Depth 12
}
catch {
    Write-Error $_.Exception.Message
    exit 1
}
