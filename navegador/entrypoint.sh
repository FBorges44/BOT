#!/bin/sh
set -eu

# Perfil temporário: a sessão (cookies do sistema) some quando o container reinicia.
PERFIL="$(mktemp -d)"

Xvfb "$DISPLAY" -screen 0 "$RESOLUCAO" -nolisten tcp &
sleep 1
fluxbox >/dev/null 2>&1 &

# Tela remota: VNC só em localhost, publicado via websockify/noVNC na 6080 (rede interna).
x11vnc -display "$DISPLAY" -localhost -forever -shared -nopw -quiet &
websockify --web /usr/share/novnc 6080 127.0.0.1:5900 &

# CDP fica em 127.0.0.1:9222; o socat repassa para a rede interna (porta 9223),
# usada apenas pelo container 'app'. Esta porta NUNCA deve ser publicada.
socat TCP-LISTEN:9223,fork,reuseaddr TCP:127.0.0.1:9222 &

# --no-sandbox: o sandbox do Chromium não funciona no perfil padrão do Docker;
# o isolamento é feito pelo próprio container (usuário sem privilégios, sem portas publicadas).
while true; do
  chromium \
    --user-data-dir="$PERFIL" \
    --remote-debugging-port=9222 \
    --no-sandbox \
    --no-first-run --no-default-browser-check \
    --disable-dev-shm-usage --disable-features=Translate \
    --password-store=basic \
    --start-maximized \
    "$URL_INICIAL" || true
  # Se o engenheiro fechar o navegador, reabre com perfil limpo.
  rm -rf "$PERFIL"; PERFIL="$(mktemp -d)"
  sleep 1
done
