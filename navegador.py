"""Funções em comum: abrir o navegador e achar campos na página."""

from pathlib import Path

from configuracao import ENDERECO, VELOCIDADE

PASTA = Path(__file__).parent


def abrir(playwright, arquivo_treino="formulario.html"):
    """Abre o navegador no sistema (ou no formulário de teste) e devolve a página.

    arquivo_treino: formulário desta pasta usado quando ENDERECO está vazio.
    """
    navegador = playwright.chromium.launch(headless=False, slow_mo=VELOCIDADE)
    contexto = navegador.new_context()
    pagina = contexto.new_page()

    if ENDERECO:
        pagina.goto(ENDERECO)
        # Você faz o login com o SEU usuário. O robô não digita nem guarda senha.
        input("\n>>> Faça login no navegador, abra a tela do formulário e pressione Enter aqui...")
        # Se o sistema abriu a tela em outra aba, usamos a aba mais recente.
        pagina = contexto.pages[-1]
    else:
        pagina.goto((PASTA / arquivo_treino).as_uri())

    return navegador, pagina


def achar_campo(pagina, nome):
    """Procura o campo com name="..." na página e também dentro de frames.

    Muitos sistemas antigos montam a tela com <iframe>/<frame>; nesses casos
    o campo não está na página principal, e sim dentro de um frame.
    """
    for frame in pagina.frames:
        campo = frame.locator(f'[name="{nome}"]')
        if campo.count() > 0:
            return campo.first
    return None
