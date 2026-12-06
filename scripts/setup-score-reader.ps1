$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot -Parent
$toolsDir = Join-Path $project '.tools'
New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null
$reader = Join-Path $toolsDir 'omr/Audiveris/Audiveris.exe'
if (-not (Test-Path -LiteralPath $reader)) {
    $name = 'Audiveris-5.11.0-windowsConsole-x86_64.msi'
    $msi = Join-Path $toolsDir $name
    Invoke-WebRequest "https://github.com/Audiveris/audiveris/releases/download/5.11.0/$name" -OutFile $msi
    $expected = '5F1B4E96A12C53C7DA426814B76E599363C4181E291855996E0A6878DDA95F71'
    if ((Get-FileHash -LiteralPath $msi -Algorithm SHA256).Hash -ne $expected) {
        throw 'Nieprawidłowa suma kontrolna pakietu Audiveris.'
    }
    $dest = Join-Path $toolsDir 'omr'
    $process = Start-Process msiexec.exe -ArgumentList @('/a', ('"' + $msi + '"'), '/qn', ('TARGETDIR="' + $dest + '"')) -WindowStyle Hidden -Wait -PassThru
    if ($process.ExitCode -ne 0) { throw "Rozpakowanie Audiveris zwróciło kod $($process.ExitCode)." }
}
python -m pip install --target (Join-Path $toolsDir 'score-python') 'music21==9.9.2' 'defusedxml==0.7.1' pillow pypdf
exit $LASTEXITCODE
