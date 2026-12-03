import json
import os
import re
import shutil
import threading
from pathlib import Path

import pytest
from werkzeug.security import generate_password_hash
from werkzeug.serving import make_server

from plataforma import criar_app
from plataforma.config import RAIZ, Config

EMAIL = "eng@teste.com"
SENHA = "SenhaForte12345"


def _chrome():
    """Chrome/Chromium disponível para os testes de ponta a ponta (ou None)."""
    if os.getenv("CHROME_EXECUTAVEL"):
        return os.getenv("CHROME_EXECUTAVEL")
    for c in ("google-chrome", "chromium", "chromium-browser"):
        if shutil.which(c):
            return shutil.which(c)
    return None  # usa o Chromium instalado pelo `playwright install`


@pytest.fixture
def cfg(tmp_path: Path) -> Config:
    usuarios = tmp_path / "usuarios.json"
    usuarios.write_text(json.dumps({"usuarios": [
        {"email": EMAIL, "nome": "Eng. Teste", "senha_hash": generate_password_hash(SENHA)}
    ]}))
    c = Config()
    c.arquivo_usuarios = usuarios
    c.arquivo_mapa = RAIZ / "config" / "mapa_campos.json"
    c.pasta_capturas = tmp_path / "capturas"
    c.modo_navegador = "local"
    c.navegador_headless = True
    c.chrome_executavel = _chrome()
    c.hosts_permitidos = ["127.0.0.1", "localhost"]
    c.hosts_restritos = ["caixa.gov.br"]
    c.automacao_autorizada = False
    c.autorizacao_referencia = ""
    c.timeout_ms = 10000
    return c


@pytest.fixture(autouse=True)
def _zerar_tentativas():
    from plataforma import auth
    auth._tentativas.clear()
    yield
    auth._tentativas.clear()


@pytest.fixture
def app(cfg):
    a = criar_app(cfg)
    a.config["TESTING"] = True
    return a


@pytest.fixture
def cliente(app):
    return app.test_client()


def csrf_de(html: str) -> str:
    m = re.search(r'name="csrf_token" value="([^"]+)"', html) or re.search(r'data-csrf="([^"]+)"', html)
    assert m, "token CSRF não encontrado"
    return m.group(1)


@pytest.fixture
def logado(cliente):
    token = csrf_de(cliente.get("/login").get_data(as_text=True))
    r = cliente.post("/login", data={"email": EMAIL, "senha": SENHA, "csrf_token": token})
    assert r.status_code == 302
    painel = cliente.get("/painel").get_data(as_text=True)
    cliente.csrf = csrf_de(painel.split('id="formDados"')[1])
    return cliente


@pytest.fixture
def servidor(app, cfg):
    """Sobe o Flask de verdade numa porta livre para o navegador acessar /alvo-teste."""
    srv = make_server("127.0.0.1", 0, app, threaded=True)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    cfg.url_alvo_local = f"http://127.0.0.1:{srv.server_port}/alvo-teste"
    yield cfg
    srv.shutdown()
