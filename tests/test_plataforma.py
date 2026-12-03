import pytest

from plataforma.automacao import ErroAutomacao, verificar_permissao
from plataforma.config import RAIZ
from plataforma.mapa import MapaInvalido, carregar_mapa, validar_dados
from tests.conftest import EMAIL, csrf_de

DADOS_OK = {
    "municipio": "Teresina", "estado": "PI", "endereco": "Rua Exemplo, 100",
    "tipo_imovel": "Residencial", "area_construida": "120,50", "area_terreno": "250",
    "padrao_construtivo": "Médio", "estado_conservacao": "Bom", "observacoes": "Teste",
}


# ---------------- Mapa e validação ----------------

def test_mapa_padrao_carrega():
    mapa = carregar_mapa(RAIZ / "config" / "mapa_campos.json")
    assert [c.id for c in mapa.campos][0] == "municipio"


def test_mapa_recusa_botao_de_envio(tmp_path):
    p = tmp_path / "m.json"
    p.write_text('{"campos":[{"id":"x","rotulo":"X","seletor":"button[type=submit]"}]}')
    with pytest.raises(MapaInvalido):
        carregar_mapa(p)


def test_validacao_converte_numero_e_aponta_erros():
    mapa = carregar_mapa(RAIZ / "config" / "mapa_campos.json")
    limpos, erros = validar_dados(mapa, DADOS_OK)
    assert not erros and limpos["area_construida"] == "120.50"

    _, erros = validar_dados(mapa, {**DADOS_OK, "estado": "Piauí", "tipo_imovel": "Castelo", "municipio": ""})
    assert set(erros) == {"estado", "tipo_imovel", "municipio"}


# ---------------- Trava de autorização ----------------

def test_trava_hosts(cfg):
    verificar_permissao("http://127.0.0.1:5000/alvo-teste", cfg)
    with pytest.raises(ErroAutomacao, match="lista de sistemas permitidos"):
        verificar_permissao("https://exemplo.com/form", cfg)


def test_host_restrito_exige_autorizacao(cfg):
    cfg.hosts_permitidos.append("caixa.gov.br")
    with pytest.raises(ErroAutomacao, match="não foi autorizada"):
        verificar_permissao("https://sistema.caixa.gov.br/pagina1", cfg)
    cfg.automacao_autorizada, cfg.autorizacao_referencia = True, "Ofício nº 123/2026"
    verificar_permissao("https://sistema.caixa.gov.br/pagina1", cfg)


def test_config_autorizada_sem_referencia_nao_sobe(cfg):
    cfg.automacao_autorizada, cfg.autorizacao_referencia = True, ""
    with pytest.raises(RuntimeError):
        cfg.validar()


# ---------------- Acesso ----------------

def test_painel_exige_login(cliente):
    assert cliente.get("/painel").status_code == 302
    assert cliente.post("/api/preencher", json=DADOS_OK).status_code == 401


def test_login_errado_e_bloqueio(cliente):
    for _ in range(5):
        token = csrf_de(cliente.get("/login").get_data(as_text=True))
        assert cliente.post("/login", data={"email": EMAIL, "senha": "errada", "csrf_token": token}).status_code == 401
    token = csrf_de(cliente.get("/login").get_data(as_text=True))
    r = cliente.post("/login", data={"email": EMAIL, "senha": "SenhaForte12345", "csrf_token": token})
    assert "Muitas tentativas" in r.get_data(as_text=True)


def test_login_sem_csrf_recusado(cliente):
    assert cliente.post("/login", data={"email": EMAIL, "senha": "x"}).status_code == 403


def test_api_exige_csrf(logado):
    assert logado.post("/api/preencher", json=DADOS_OK).status_code == 403


def test_api_valida_dados(logado):
    r = logado.post("/api/preencher", json={**DADOS_OK, "estado": "XYZ"}, headers={"X-CSRF-Token": logado.csrf})
    assert r.status_code == 422 and "estado" in r.get_json()["erros"]


def test_cabecalhos_de_seguranca(cliente):
    r = cliente.get("/login")
    assert "default-src 'self'" in r.headers["Content-Security-Policy"]
    assert r.headers["X-Content-Type-Options"] == "nosniff"


def test_sessao_valida_para_tela_remota(cliente, logado):
    assert logado.get("/interno/sessao-valida").status_code == 204


# ---------------- Ponta a ponta (navegador real) ----------------

def test_preenchimento_ponta_a_ponta(logado, servidor):
    r = logado.post("/api/preencher", json=DADOS_OK, headers={"X-CSRF-Token": logado.csrf})
    corpo = r.get_json()
    assert r.status_code == 200, corpo
    assert corpo["sucesso"] is True
    assert all(c["conferido"] for c in corpo["campos"].values())
    assert corpo["captura"]
    assert logado.get(corpo["captura"]).status_code == 200


def test_campo_inexistente_gera_falha_parcial(logado, servidor, tmp_path):
    mapa = (RAIZ / "config" / "mapa_campos.json").read_text(encoding="utf-8")
    alterado = tmp_path / "mapa.json"
    alterado.write_text(mapa.replace('[name=\\"municipio\\"]', '[name=\\"nao_existe\\"]'), encoding="utf-8")
    servidor.arquivo_mapa = alterado
    r = logado.post("/api/preencher", json=DADOS_OK, headers={"X-CSRF-Token": logado.csrf})
    corpo = r.get_json()
    assert r.status_code == 207 and corpo["sucesso"] is False
    assert corpo["campos"]["municipio"]["erro"] == "campo não encontrado na página"
    assert corpo["campos"]["estado"]["conferido"] is True


def test_automacao_recusa_host_nao_permitido(logado, servidor):
    servidor.url_alvo_local = "http://exemplo.com/form"
    r = logado.post("/api/preencher", json=DADOS_OK, headers={"X-CSRF-Token": logado.csrf})
    assert r.status_code == 409 and "não está na lista" in r.get_json()["mensagem"]


def test_endpoint_ws_reescreve_host(monkeypatch):
    import io
    import json as _json

    from plataforma import automacao

    capturado = {}

    def falso_urlopen(req, timeout):
        capturado["host"] = req.get_header("Host")
        capturado["url"] = req.full_url
        return io.BytesIO(_json.dumps({"webSocketDebuggerUrl": "ws://127.0.0.1:9222/devtools/browser/abc"}).encode())

    monkeypatch.setattr(automacao.urllib.request, "urlopen", falso_urlopen)
    ws = automacao.endpoint_ws("http://172.28.0.10:9223")
    assert ws == "ws://172.28.0.10:9223/devtools/browser/abc"
    assert capturado == {"host": "localhost", "url": "http://172.28.0.10:9223/json/version"}


def test_mapear_gera_rascunho_valido(logado, servidor, tmp_path):
    import json as _json

    r = logado.post("/api/mapear", headers={"X-CSRF-Token": logado.csrf})
    corpo = r.get_json()
    assert r.status_code == 200, corpo
    mapa = corpo["mapa"]
    ids = [c["id"] for c in mapa["campos"]]
    assert ids[:3] == ["municipio", "estado", "endereco"] and len(ids) == 9
    assert next(c for c in mapa["campos"] if c["id"] == "tipo_imovel")["opcoes"] == ["Residencial", "Comercial"]
    assert mapa["campos"][0]["rotulo"] == "Município"
    # O rascunho é aceito pelo carregador de mapas e não contém botões
    arq = tmp_path / "rascunho.json"
    arq.write_text(_json.dumps(mapa), encoding="utf-8")
    assert len(carregar_mapa(arq).campos) == 9
