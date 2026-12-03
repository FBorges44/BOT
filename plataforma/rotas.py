import logging

from flask import (Blueprint, abort, current_app, jsonify, redirect, render_template,
                   request, send_from_directory, session, url_for)

from plataforma import auth
from plataforma.automacao import ErroAutomacao, executar, mapear
from plataforma.mapa import MapaInvalido, carregar_mapa, validar_dados

log = logging.getLogger("plataforma.auditoria")
bp = Blueprint("rotas", __name__)


def _cfg():
    return current_app.config["APP_CFG"]


@bp.get("/")
def inicio():
    return redirect(url_for("rotas.painel" if "usuario" in session else "rotas.login"))


@bp.route("/login", methods=["GET", "POST"])
def login():
    erro = None
    if request.method == "POST":
        auth.verificar_csrf()
        email = request.form.get("email", "").strip()
        senha = request.form.get("senha", "")
        if auth.bloqueado(email):
            erro = "Muitas tentativas. Aguarde 15 minutos e tente novamente."
            log.warning("login_bloqueado email=%s ip=%s", email, request.remote_addr)
        else:
            usuario = auth.autenticar(email, senha)
            if usuario:
                auth.limpar_falhas(email)
                auth.iniciar_sessao(usuario)
                log.info("login_ok email=%s ip=%s", usuario["email"], request.remote_addr)
                return redirect(url_for("rotas.painel"))
            auth.registrar_falha(email)
            log.info("login_falhou email=%s ip=%s", email, request.remote_addr)
            erro = "E-mail ou senha inválidos."
    return render_template("login.html", erro=erro, csrf=auth.token_csrf()), (401 if erro else 200)


@bp.post("/logout")
@auth.exige_login()
def logout():
    log.info("logout email=%s", session["usuario"]["email"])
    session.clear()
    return redirect(url_for("rotas.login"))


@bp.get("/painel")
@auth.exige_login()
def painel():
    cfg = _cfg()
    mapa = carregar_mapa(cfg.arquivo_mapa)
    return render_template(
        "painel.html",
        usuario=session["usuario"],
        csrf=auth.token_csrf(),
        pagina=mapa.pagina,
        campos=[c.publico() for c in mapa.campos],
        modo_remoto=cfg.modo_navegador == "cdp",
        url_tela_remota=cfg.url_tela_remota,
    )


@bp.post("/api/preencher")
@auth.exige_login(api=True)
def api_preencher():
    cfg = _cfg()
    try:
        mapa = carregar_mapa(cfg.arquivo_mapa)
    except MapaInvalido as exc:
        log.error("mapa_invalido %s", exc)
        return jsonify(sucesso=False, mensagem="Configuração de campos inválida. Avise o suporte."), 500

    dados = request.get_json(silent=True)
    if not isinstance(dados, dict):
        return jsonify(sucesso=False, mensagem="Dados inválidos."), 400

    limpos, erros = validar_dados(mapa, dados)
    if erros:
        return jsonify(sucesso=False, mensagem="Corrija os campos destacados.", erros=erros), 422

    email = session["usuario"]["email"]
    log.info("preenchimento_iniciado email=%s campos=%d", email, len(limpos))
    try:
        resultado = executar(mapa, limpos, cfg)
    except ErroAutomacao as exc:
        log.info("preenchimento_recusado email=%s motivo=%s", email, exc)
        return jsonify(sucesso=False, mensagem=str(exc)), 409

    # Auditoria sem os valores digitados (podem conter dados pessoais)
    log.info("preenchimento_finalizado email=%s sucesso=%s campos_ok=%d/%d",
             email, resultado.sucesso,
             sum(1 for r in resultado.campos.values() if r["conferido"]), len(resultado.campos))
    return jsonify(
        sucesso=resultado.sucesso,
        mensagem=resultado.mensagem,
        campos=resultado.campos,
        captura=url_for("rotas.captura", nome=resultado.captura) if resultado.captura else None,
    ), (200 if resultado.sucesso else 207)


@bp.post("/api/mapear")
@auth.exige_login(api=True)
def api_mapear():
    """Lê os campos da página aberta no navegador remoto e devolve um rascunho do mapa."""
    try:
        rascunho = mapear(_cfg())
    except ErroAutomacao as exc:
        return jsonify(sucesso=False, mensagem=str(exc)), 409
    log.info("mapeamento email=%s campos=%d", session["usuario"]["email"], len(rascunho["campos"]))
    return jsonify(sucesso=True, mensagem=f"{len(rascunho['campos'])} campos encontrados.", mapa=rascunho)


@bp.get("/capturas/<path:nome>")
@auth.exige_login()
def captura(nome):
    if "/" in nome or ".." in nome or not nome.endswith(".png"):
        abort(404)
    return send_from_directory(_cfg().pasta_capturas, nome, max_age=0)


@bp.get("/alvo-teste")
def alvo_teste():
    """Página fictícia que simula a 1ª página do sistema, para testes."""
    return render_template("alvo_teste.html")


@bp.get("/saude")
def saude():
    return jsonify(status="ok")


@bp.get("/interno/sessao-valida")
def sessao_valida():
    """Usado pelo nginx (auth_request) para proteger a tela remota (noVNC)."""
    return ("", 204) if "usuario" in session else ("", 401)
