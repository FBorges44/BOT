"""Preenchimento da primeira página em um navegador remoto (Playwright).

Regras do MVP:
- Só atua em página cujo host esteja em HOSTS_PERMITIDOS.
- Host restrito (ex.: caixa.gov.br) exige AUTOMACAO_AUTORIZADA=true + referência formal.
- Nunca clica em enviar/salvar/finalizar. Só preenche e confere.
- Não lê, não digita e não guarda credenciais: o login no sistema é feito
  pelo próprio engenheiro na tela remota.
- Não interage com CAPTCHA, MFA ou qualquer controle de acesso.
"""

import json
import logging
import re
import threading
import urllib.request
import uuid
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import datetime
from urllib.parse import urlparse

from playwright.sync_api import Error as ErroPlaywright
from playwright.sync_api import Page, sync_playwright

from plataforma.config import Config
from plataforma.mapa import Campo, Mapa

log = logging.getLogger(__name__)

# Um preenchimento por vez neste MVP (uma sessão de navegador remoto).
_trava = threading.Lock()


class ErroAutomacao(Exception):
    """Erro com mensagem segura para mostrar ao engenheiro."""


@dataclass
class Resultado:
    sucesso: bool
    mensagem: str
    campos: dict = field(default_factory=dict)  # id -> {"preenchido": bool, "conferido": bool, "erro": str|None}
    captura: str | None = None
    pagina_url: str | None = None


def _host(url: str) -> str:
    return (urlparse(url).hostname or "").lower()


def _casa(host: str, padroes: list[str]) -> bool:
    return any(host == p or host.endswith("." + p) for p in padroes)


def verificar_permissao(url: str, cfg: Config) -> None:
    """Levanta ErroAutomacao se a automação não puder atuar nesta URL."""
    host = _host(url)
    if not host:
        raise ErroAutomacao("Nenhuma página aberta no navegador remoto.")
    if not _casa(host, cfg.hosts_permitidos):
        raise ErroAutomacao(f"O endereço '{host}' não está na lista de sistemas permitidos.")
    if _casa(host, cfg.hosts_restritos) and not (cfg.automacao_autorizada and cfg.autorizacao_referencia):
        raise ErroAutomacao(
            "A automação deste sistema ainda não foi autorizada formalmente. "
            "Preencha manualmente ou registre a autorização (AUTORIZACAO_REFERENCIA)."
        )


def _escolher_pagina(paginas: list[Page], url_contem: str, cfg: Config) -> Page:
    candidatas = [p for p in paginas if url_contem and url_contem in p.url] or paginas
    for p in reversed(candidatas):  # a aba aberta mais recentemente primeiro
        try:
            verificar_permissao(p.url, cfg)
            return p
        except ErroAutomacao:
            continue
    if candidatas:
        verificar_permissao(candidatas[-1].url, cfg)  # gera a mensagem de erro adequada
    raise ErroAutomacao("Abra a primeira página do sistema no navegador remoto antes de preencher.")


def preencher_campo(pagina: Page, campo: Campo, valor, timeout_ms: int) -> None:
    alvo = pagina.locator(campo.seletor)
    qtd = alvo.count()
    if qtd == 0:
        raise ErroAutomacao("campo não encontrado na página")
    if qtd > 1 and campo.tipo != "caixa_marcacao":
        raise ErroAutomacao("seletor ambíguo (mais de um elemento)")
    el = alvo.first
    el.wait_for(state="visible", timeout=timeout_ms)
    if not el.is_enabled():
        raise ErroAutomacao("campo desabilitado na página")
    if campo.tipo in {"texto", "texto_longo", "numero", "data"} and not el.is_editable():
        raise ErroAutomacao("campo bloqueado para edição")

    if campo.tipo == "selecao":
        try:
            el.select_option(value=str(valor), timeout=timeout_ms)
        except ErroPlaywright:
            el.select_option(label=str(valor), timeout=timeout_ms)
    elif campo.tipo == "caixa_marcacao":
        el.set_checked(bool(valor), timeout=timeout_ms)
    else:
        el.fill(str(valor), timeout=timeout_ms)
        # Alguns sistemas só validam no 'blur'
        el.dispatch_event("change")
        el.dispatch_event("blur")


def conferir_campo(pagina: Page, campo: Campo, valor) -> bool:
    el = pagina.locator(campo.seletor).first
    if campo.tipo == "caixa_marcacao":
        return el.is_checked() == bool(valor)
    if campo.tipo == "selecao":
        atual = el.input_value()
        texto = el.evaluate("e => e.options[e.selectedIndex] ? e.options[e.selectedIndex].text : ''")
        return str(valor) in (atual, texto.strip())
    atual = el.input_value()
    if campo.tipo == "numero":
        try:
            return float(atual) == float(valor)
        except ValueError:
            return False
    return atual == str(valor)


def preencher_pagina(pagina: Page, mapa: Mapa, dados: dict, cfg: Config) -> Resultado:
    verificar_permissao(pagina.url, cfg)
    campos_res = {}
    for campo in mapa.campos:
        if campo.id not in dados:
            continue  # opcional não informado
        valor = dados[campo.id]
        try:
            preencher_campo(pagina, campo, valor, cfg.timeout_ms)
            campos_res[campo.id] = {"rotulo": campo.rotulo, "preenchido": True, "conferido": False, "erro": None}
        except (ErroAutomacao, ErroPlaywright) as exc:
            msg = str(exc) if isinstance(exc, ErroAutomacao) else "não foi possível preencher (tempo esgotado ou elemento indisponível)"
            campos_res[campo.id] = {"rotulo": campo.rotulo, "preenchido": False, "conferido": False, "erro": msg}

    for cid, r in campos_res.items():
        if r["preenchido"]:
            campo = next(c for c in mapa.campos if c.id == cid)
            r["conferido"] = conferir_campo(pagina, campo, dados[cid])
            if not r["conferido"]:
                r["erro"] = "o valor na página difere do informado"

    sucesso = bool(campos_res) and all(r["preenchido"] and r["conferido"] for r in campos_res.values())
    falhas = [r["rotulo"] for r in campos_res.values() if r["erro"]]
    mensagem = (
        "Primeira página preenchida. Confira os campos no navegador remoto antes de prosseguir."
        if sucesso else
        "Preenchimento incompleto. Verifique: " + ", ".join(falhas)
    )
    return Resultado(sucesso=sucesso, mensagem=mensagem, campos=campos_res, pagina_url=pagina.url)


def _salvar_captura(pagina: Page, cfg: Config) -> str | None:
    try:
        cfg.pasta_capturas.mkdir(parents=True, exist_ok=True)
        nome = f"{datetime.now():%Y%m%d-%H%M%S}-{uuid.uuid4().hex[:8]}.png"
        pagina.screenshot(path=str(cfg.pasta_capturas / nome), full_page=True)
        return nome
    except ErroPlaywright:
        log.warning("Falha ao salvar captura de tela")
        return None


@contextmanager
def _pagina_alvo(cfg: Config, url_contem: str = ""):
    """Entrega a página em que a automação vai atuar, já com a trava verificada.

    - cdp: a aba que o engenheiro abriu no navegador remoto (sessão dele, não é fechada);
    - local: um Chromium descartável abrindo URL_ALVO_LOCAL (desenvolvimento/testes).
    """
    if not _trava.acquire(timeout=1):
        raise ErroAutomacao("Já existe uma operação em andamento. Aguarde e tente novamente.")
    try:
        with sync_playwright() as pw:
            if cfg.modo_navegador == "cdp":
                try:
                    ws = endpoint_ws(cfg.cdp_url, cfg.timeout_ms / 1000)
                except (OSError, ValueError, KeyError) as exc:
                    raise ErroAutomacao("Navegador remoto indisponível. Tente novamente em instantes.") from exc
                navegador = pw.chromium.connect_over_cdp(ws, timeout=cfg.timeout_ms)
                paginas = [p for ctx in navegador.contexts for p in ctx.pages]
                pagina = _escolher_pagina(paginas, url_contem, cfg)
                pagina.bring_to_front()
                yield pagina
            else:
                verificar_permissao(cfg.url_alvo_local, cfg)
                opcoes = {"headless": cfg.navegador_headless}
                if cfg.chrome_executavel:
                    opcoes["executable_path"] = cfg.chrome_executavel
                navegador = pw.chromium.launch(**opcoes)
                try:
                    pagina = navegador.new_context().new_page()
                    pagina.goto(cfg.url_alvo_local, wait_until="domcontentloaded", timeout=cfg.timeout_ms)
                    yield pagina
                finally:
                    navegador.close()
    except ErroPlaywright as exc:
        log.exception("Erro do Playwright")
        raise ErroAutomacao("Não foi possível comunicar com o navegador remoto.") from exc
    finally:
        _trava.release()


def executar(mapa: Mapa, dados: dict, cfg: Config) -> Resultado:
    """Preenche a primeira página (rota /api/preencher)."""
    with _pagina_alvo(cfg, mapa.url_contem) as pagina:
        resultado = preencher_pagina(pagina, mapa, dados, cfg)
        resultado.captura = _salvar_captura(pagina, cfg)
        return resultado


# Lê a estrutura (nunca os valores) dos campos editáveis visíveis da página.
_JS_MAPEAR = """
() => {
  const visivel = e => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  const limpa = t => (t || '').replace(/\\s+/g, ' ').replace(/[*:]\\s*$/, '').trim();
  const rotulo = e => {
    if (e.id) { const l = document.querySelector(`label[for="${CSS.escape(e.id)}"]`); if (l) return limpa(l.innerText); }
    const pai = e.closest('label'); if (pai) return limpa(pai.innerText);
    if (e.getAttribute('aria-label')) return limpa(e.getAttribute('aria-label'));
    if (e.title) return limpa(e.title);
    if (e.placeholder) return limpa(e.placeholder);
    const celula = e.closest('td'); if (celula && celula.previousElementSibling) return limpa(celula.previousElementSibling.innerText);
    return '';
  };
  const ignorar = new Set(['hidden','submit','button','reset','image','file','password']);
  return [...document.querySelectorAll('input, select, textarea')]
    .filter(e => visivel(e) && !e.disabled && !e.readOnly && !ignorar.has((e.type || '').toLowerCase()))
    .map(e => ({
      tag: e.tagName.toLowerCase(), type: (e.type || '').toLowerCase(),
      name: e.getAttribute('name'), id: e.id || null, rotulo: rotulo(e),
      obrigatorio: e.required || e.getAttribute('aria-required') === 'true',
      maxlength: e.maxLength > 0 ? e.maxLength : null,
      opcoes: e.tagName === 'SELECT' ? [...e.options].filter(o => o.value !== '').map(o => o.value) : [],
    }));
}
"""


def _seletor(c: dict) -> str | None:
    if c.get("name"):
        return f'[name="{c["name"]}"]'
    if c.get("id"):
        return f'[id="{c["id"]}"]'
    return None


def _tipo(c: dict) -> str:
    if c["tag"] == "select":
        return "selecao"
    if c["tag"] == "textarea":
        return "texto_longo"
    return {"checkbox": "caixa_marcacao", "number": "numero", "date": "data"}.get(c["type"], "texto")


def mapear(cfg: Config) -> dict:
    """Gera um rascunho de mapa_campos.json a partir da página aberta (rota /api/mapear)."""
    with _pagina_alvo(cfg) as pagina:
        brutos = pagina.evaluate(_JS_MAPEAR)
        titulo = pagina.title()
        caminho = urlparse(pagina.url).path

    campos, usados = [], set()
    for c in brutos:
        seletor = _seletor(c)
        if not seletor or seletor in usados or c["type"] == "radio":
            continue  # sem identificador estável, repetido ou grupo de rádio (mapear à mão)
        usados.add(seletor)
        ident = re.sub(r"[^a-z0-9_]", "_", (c.get("name") or c.get("id")).lower()).strip("_")
        campo = {
            "id": ident, "rotulo": c["rotulo"] or ident, "seletor": seletor,
            "tipo": _tipo(c), "obrigatorio": bool(c["obrigatorio"]),
        }
        if c.get("maxlength") and campo["tipo"] in {"texto", "texto_longo"}:
            campo["tamanho_max"] = c["maxlength"]
        if campo["tipo"] == "selecao":
            campo["opcoes"] = c["opcoes"]
        campos.append(campo)

    if not campos:
        raise ErroAutomacao("Nenhum campo editável encontrado nesta página.")
    return {
        "_comentario": "Rascunho gerado automaticamente. Revise rótulos, remova campos que não devem ser preenchidos e ajuste a ordem.",
        "pagina": titulo or "Primeira página",
        "url_contem": caminho,
        "campos": campos,
    }


def endpoint_ws(cdp_url: str, timeout_s: float = 5) -> str:
    """Descobre o WebSocket do Chromium remoto.

    O Chromium só aceita Host 'localhost'/IP nas rotas /json e devolve um
    endereço ws://127.0.0.1:9222/...; reescrevemos para o host/porta do
    repasse interno (container 'navegador').
    """
    base = urlparse(cdp_url)
    req = urllib.request.Request(f"{base.scheme}://{base.netloc}/json/version", headers={"Host": "localhost"})
    with urllib.request.urlopen(req, timeout=timeout_s) as resp:  # noqa: S310 - URL interna configurada
        ws = urlparse(json.loads(resp.read())["webSocketDebuggerUrl"])
    return ws._replace(netloc=base.netloc).geturl()


