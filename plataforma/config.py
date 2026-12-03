"""Configuração do MVP 01, lida de variáveis de ambiente (.env)."""

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

RAIZ = Path(__file__).resolve().parents[1]
load_dotenv(RAIZ / ".env")


def _bool(nome: str, padrao: bool = False) -> bool:
    return os.getenv(nome, str(padrao)).strip().lower() in {"1", "true", "sim", "yes"}


def _lista(nome: str, padrao: str = "") -> list[str]:
    return [v.strip().lower() for v in os.getenv(nome, padrao).split(",") if v.strip()]


@dataclass
class Config:
    ambiente: str = field(default_factory=lambda: os.getenv("AMBIENTE", "desenvolvimento"))
    chave_secreta: str = field(default_factory=lambda: os.getenv("FLASK_SECRET_KEY") or secrets.token_hex(32))
    cookie_seguro: bool = field(default_factory=lambda: _bool("COOKIE_SEGURO", False))
    # true quando a aplicação roda atrás do nginx (usa o IP real do cliente)
    atras_de_proxy: bool = field(default_factory=lambda: _bool("ATRAS_DE_PROXY", False))
    proxies_a_frente: int = field(default_factory=lambda: int(os.getenv("PROXIES_A_FRENTE", "1")))

    arquivo_usuarios: Path = field(default_factory=lambda: Path(os.getenv("ARQUIVO_USUARIOS", RAIZ / "config" / "usuarios.json")))
    arquivo_mapa: Path = field(default_factory=lambda: Path(os.getenv("ARQUIVO_MAPA", RAIZ / "config" / "mapa_campos.json")))
    pasta_capturas: Path = field(default_factory=lambda: Path(os.getenv("PASTA_CAPTURAS", RAIZ / "capturas")))

    # --- Navegador remoto ---
    # "cdp": conecta a um Chromium já aberto no servidor (container 'navegador'),
    #        no qual o engenheiro fez o próprio login pela tela remota (noVNC).
    # "local": abre um Chromium nesta máquina (apenas para desenvolvimento/testes).
    modo_navegador: str = field(default_factory=lambda: os.getenv("MODO_NAVEGADOR", "local"))
    cdp_url: str = field(default_factory=lambda: os.getenv("CDP_URL", "http://navegador:9222"))
    url_alvo_local: str = field(default_factory=lambda: os.getenv("URL_ALVO_LOCAL", "http://127.0.0.1:5000/alvo-teste"))
    navegador_headless: bool = field(default_factory=lambda: _bool("NAVEGADOR_HEADLESS", True))
    chrome_executavel: str | None = field(default_factory=lambda: os.getenv("CHROME_EXECUTAVEL") or None)
    timeout_ms: int = field(default_factory=lambda: int(os.getenv("TIMEOUT_MS", "15000")))
    url_tela_remota: str = field(default_factory=lambda: os.getenv("URL_TELA_REMOTA", "/tela-remota/vnc.html?autoconnect=1&resize=scale&path=tela-remota/websockify"))

    # --- Trava de autorização ---
    # A automação só atua em páginas cujo host esteja nesta lista.
    hosts_permitidos: list[str] = field(default_factory=lambda: _lista("HOSTS_PERMITIDOS", "127.0.0.1,localhost,app"))
    # Hosts que só podem ser automatizados com autorização formal registrada.
    hosts_restritos: list[str] = field(default_factory=lambda: _lista("HOSTS_RESTRITOS", "caixa.gov.br"))
    automacao_autorizada: bool = field(default_factory=lambda: _bool("AUTOMACAO_AUTORIZADA", False))
    autorizacao_referencia: str = field(default_factory=lambda: os.getenv("AUTORIZACAO_REFERENCIA", "").strip())

    @property
    def em_producao(self) -> bool:
        return self.ambiente.lower() == "producao"

    def validar(self) -> None:
        if self.em_producao:
            if not os.getenv("FLASK_SECRET_KEY") or len(os.getenv("FLASK_SECRET_KEY", "")) < 32:
                raise RuntimeError("Defina FLASK_SECRET_KEY com 32+ caracteres em produção.")
            if not self.cookie_seguro:
                raise RuntimeError("COOKIE_SEGURO=true é obrigatório em produção (HTTPS).")
        if self.automacao_autorizada and not self.autorizacao_referencia:
            raise RuntimeError(
                "AUTOMACAO_AUTORIZADA=true exige AUTORIZACAO_REFERENCIA "
                "(nº do ofício/termo/contrato que permite a automação)."
            )
