"""Cria ou atualiza um usuário da plataforma (a senha é pedida no terminal).

Uso:
    python -m scripts.criar_usuario engenheiro@empresa.com "Nome do Engenheiro"
"""

import getpass
import json
import sys

from werkzeug.security import generate_password_hash

from plataforma.config import Config


def senha_forte(senha: str) -> list[str]:
    problemas = []
    if len(senha) < 12:
        problemas.append("mínimo de 12 caracteres")
    if not any(c.isupper() for c in senha) or not any(c.islower() for c in senha):
        problemas.append("letras maiúsculas e minúsculas")
    if not any(c.isdigit() for c in senha):
        problemas.append("ao menos um número")
    return problemas


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    email, nome = sys.argv[1].strip().lower(), sys.argv[2].strip()
    senha = getpass.getpass("Senha: ")
    if senha != getpass.getpass("Repita a senha: "):
        print("As senhas não conferem.")
        return 1
    if problemas := senha_forte(senha):
        print("Senha fraca: " + ", ".join(problemas))
        return 1

    caminho = Config().arquivo_usuarios
    caminho.parent.mkdir(parents=True, exist_ok=True)
    dados = json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else {"usuarios": []}
    dados["usuarios"] = [u for u in dados["usuarios"] if u["email"].lower() != email]
    dados["usuarios"].append({"email": email, "nome": nome, "senha_hash": generate_password_hash(senha), "ativo": True})
    caminho.write_text(json.dumps(dados, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Usuário {email} salvo em {caminho}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
