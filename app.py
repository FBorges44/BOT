"""Ponto de entrada. Desenvolvimento: `python app.py`. Produção: gunicorn (ver Dockerfile)."""

from plataforma import criar_app

app = criar_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
