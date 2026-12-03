import logging
from datetime import timedelta

from flask import Flask, jsonify, render_template, request
from werkzeug.middleware.proxy_fix import ProxyFix

from plataforma.config import Config


def criar_app(cfg: Config | None = None) -> Flask:
    cfg = cfg or Config()
    cfg.validar()

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")

    app = Flask(__name__)
    app.config.update(
        APP_CFG=cfg,
        SECRET_KEY=cfg.chave_secreta,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=cfg.cookie_seguro,
        SESSION_COOKIE_NAME="laudoai_sessao",
        PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
        MAX_CONTENT_LENGTH=64 * 1024,
    )

    if cfg.atras_de_proxy:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=cfg.proxies_a_frente, x_proto=cfg.proxies_a_frente)

    app.json.sort_keys = False  # mantém a ordem dos campos definida no mapa

    from plataforma.rotas import bp
    app.register_blueprint(bp)

    @app.after_request
    def cabecalhos_seguranca(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "same-origin")
        resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        resp.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-src 'self'",
        )
        if cfg.cookie_seguro:
            resp.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return resp

    @app.errorhandler(403)
    def proibido(e):
        if request.path.startswith("/api/"):
            return jsonify(sucesso=False, mensagem=e.description), 403
        return render_template("erro.html", mensagem=e.description), 403

    return app
