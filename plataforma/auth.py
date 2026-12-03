"""Acesso à plataforma: usuários em arquivo JSON com senha em hash (scrypt),
sessão em cookie assinado, proteção CSRF e bloqueio após tentativas falhas.

Para o MVP não há banco de dados. Crie usuários com:
    python -m scripts.criar_usuario email@exemplo.com "Nome"
"""

import hmac
import json
import secrets
import threading
import time
from functools import wraps
from pathlib import Path

from flask import abort, current_app, jsonify, redirect, request, session, url_for
from werkzeug.security import check_password_hash, generate_password_hash

MAX_TENTATIVAS = 5
JANELA_BLOQUEIO_S = 15 * 60
_tentativas: dict[str, list[float]] = {}
_trava = threading.Lock()

# Hash fixo usado quando o e-mail não existe, para o tempo de resposta não revelar isso.
_HASH_FALSO = generate_password_hash(secrets.token_hex(16))


def carregar_usuarios(caminho: Path) -> dict:
    if not Path(caminho).exists():
        return {}
    dados = json.loads(Path(caminho).read_text(encoding="utf-8"))
    return {u["email"].lower(): u for u in dados.get("usuarios", []) if u.get("ativo", True)}


def _chave_limite(email: str) -> str:
    return f"{request.remote_addr}|{email.lower()}"


def bloqueado(email: str) -> bool:
    agora = time.time()
    with _trava:
        registros = [t for t in _tentativas.get(_chave_limite(email), []) if agora - t < JANELA_BLOQUEIO_S]
        _tentativas[_chave_limite(email)] = registros
        return len(registros) >= MAX_TENTATIVAS


def registrar_falha(email: str) -> None:
    with _trava:
        _tentativas.setdefault(_chave_limite(email), []).append(time.time())


def limpar_falhas(email: str) -> None:
    with _trava:
        _tentativas.pop(_chave_limite(email), None)


def autenticar(email: str, senha: str) -> dict | None:
    usuarios = carregar_usuarios(current_app.config["APP_CFG"].arquivo_usuarios)
    usuario = usuarios.get(email.strip().lower())
    hash_ = usuario["senha_hash"] if usuario else _HASH_FALSO
    try:
        ok = check_password_hash(hash_, senha)
    except ValueError:
        ok = False
    return usuario if (usuario and ok) else None


def iniciar_sessao(usuario: dict) -> None:
    session.clear()  # evita fixação de sessão
    session["usuario"] = {"email": usuario["email"], "nome": usuario.get("nome", usuario["email"])}
    session["csrf"] = secrets.token_urlsafe(32)
    session.permanent = True


def token_csrf() -> str:
    if "csrf" not in session:
        session["csrf"] = secrets.token_urlsafe(32)
    return session["csrf"]


def verificar_csrf() -> None:
    enviado = request.headers.get("X-CSRF-Token") or request.form.get("csrf_token", "")
    if not enviado or not hmac.compare_digest(enviado, session.get("csrf", "")):
        abort(403, description="Token CSRF inválido. Recarregue a página.")


def exige_login(api: bool = False):
    def decorador(func):
        @wraps(func)
        def envolto(*args, **kwargs):
            if "usuario" not in session:
                if api:
                    return jsonify({"sucesso": False, "mensagem": "Sessão expirada. Entre novamente."}), 401
                return redirect(url_for("rotas.login"))
            if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
                verificar_csrf()
            return func(*args, **kwargs)
        return envolto
    return decorador
