"""Hook PreToolUse: bloqueia comandos de shell que deletam arquivos ou dados."""

import json
import re
import sys

PADROES = [
    # Bash / Linux
    r"(^|[\s;&|(`])(rm|rmdir|unlink|shred|truncate)(\s|$)",
    r"\bfind\b.*\s-delete\b",
    r"\bgit\s+clean\b",
    # Windows / PowerShell
    r"(^|[\s;&|(`])(del|erase|rd|ri)(\s|$)",
    r"\bRemove-Item\b",
    r"\bClear-Content\b",
    # Python
    r"\bos\.(remove|unlink|rmdir)\b",
    r"\bshutil\.rmtree\b",
    r"\.unlink\(",
    # SQL
    r"\b(DELETE\s+FROM|DROP\s+(TABLE|DATABASE)|TRUNCATE\s+TABLE)\b",
]

dados = json.load(sys.stdin)
comando = dados.get("tool_input", {}).get("command", "")

for padrao in PADROES:
    if re.search(padrao, comando, re.IGNORECASE):
        print(
            json.dumps(
                {
                    "hookSpecificOutput": {
                        "hookEventName": "PreToolUse",
                        "permissionDecision": "deny",
                        "permissionDecisionReason": (
                            "Comando bloqueado: exclusão de arquivos ou dados não é "
                            f"permitida neste projeto (regra: {padrao})."
                        ),
                    }
                }
            )
        )
        break
