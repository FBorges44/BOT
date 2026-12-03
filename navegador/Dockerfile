# Navegador remoto: Chromium com tela virtual (Xvfb), visualizado pelo
# engenheiro via noVNC. Nenhuma porta é publicada: o nginx expõe só a tela
# (com login da plataforma) e a porta CDP fica restrita à rede interna.
FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
        chromium xvfb x11vnc novnc websockify socat fluxbox \
        fonts-dejavu fonts-liberation ca-certificates tini \
    && rm -rf /var/lib/apt/lists/*

RUN useradd --create-home --uid 1000 navegador
COPY entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

USER navegador
ENV DISPLAY=:99 \
    RESOLUCAO=1366x900x24 \
    URL_INICIAL=about:blank

EXPOSE 6080 9223
ENTRYPOINT ["/usr/bin/tini", "--", "/usr/local/bin/entrypoint.sh"]
