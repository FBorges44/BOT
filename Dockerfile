FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt \
    # Navegador local só é usado em MODO_NAVEGADOR=local (testes); em produção usamos o container 'navegador'.
    && python -m playwright install --with-deps chromium

COPY plataforma ./plataforma
COPY scripts ./scripts
COPY config/mapa_campos.json ./config/mapa_campos.json
COPY app.py .

RUN useradd --create-home --uid 1000 app && mkdir -p /app/capturas /app/config && chown -R app /app/capturas /app/config
USER app

EXPOSE 8000
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "1", "--threads", "4", "--timeout", "120", "app:app"]
