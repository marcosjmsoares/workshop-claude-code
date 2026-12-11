"""Hook PostToolUse: formata arquivos .py com o Ruff após Write/Edit."""
import json
import subprocess
import sys

dados = json.load(sys.stdin)
caminho = (dados.get("tool_response") or {}).get("filePath") or dados.get("tool_input", {}).get("file_path", "")

if caminho.endswith(".py"):
    subprocess.run([sys.executable, "-m", "ruff", "format", "--quiet", caminho], check=True)
