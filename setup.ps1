$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (!(Test-Path .venv\Scripts\python.exe)) {
    python -m venv .venv
    if ($LASTEXITCODE) { throw "venv failed" }
}
.\.venv\Scripts\python.exe -m pip install anki==26.11 PyYAML==6.0.3
if ($LASTEXITCODE) { throw "pip failed" }
if (!(Test-Path settings.yaml)) { Copy-Item settings.example.yaml settings.yaml }
Invoke-WebRequest https://raw.githubusercontent.com/skishore/makemeahanzi/master/dictionary.txt -OutFile dictionary.txt
Invoke-WebRequest https://raw.githubusercontent.com/cjkvi/cjkvi-ids/master/ids.txt -OutFile ids.txt
Invoke-WebRequest https://raw.githubusercontent.com/skishore/makemeahanzi/master/graphics.txt -OutFile graphics.txt
