"""
Preenche automaticamente o formulario.html com os dados do dados.json.

Como funciona:
  1. Lê os dados do arquivo dados.json
  2. Abre o navegador
  3. Abre o formulario.html
  4. Para cada dado, procura o campo com o mesmo "name" e preenche
  5. Espera você conferir e fecha o navegador

Para executar:  python preencher.py
"""

import json
from pathlib import Path

from playwright.sync_api import sync_playwright

# Pasta onde este arquivo está (assim o script funciona de qualquer lugar)
PASTA = Path(__file__).parent


# 1. Ler os dados -------------------------------------------------------------
# O dados.json é um "dicionário": cada chave é o name de um campo do formulário.
with open(PASTA / "dados.json", encoding="utf-8") as arquivo:
    dados = json.load(arquivo)


with sync_playwright() as p:
    # 2. Abrir o navegador ----------------------------------------------------
    # headless=False -> a janela aparece na tela
    # slow_mo=500    -> espera meio segundo entre cada ação, para você ver acontecendo
    navegador = p.chromium.launch(headless=False, slow_mo=500)
    pagina = navegador.new_page()

    # 3. Abrir o formulário ---------------------------------------------------
    # .as_uri() transforma o caminho do arquivo em um endereço "file:///..."
    pagina.goto((PASTA / "formulario.html").as_uri())

    # 4. Preencher campo por campo --------------------------------------------
    for nome, valor in dados.items():
        # Procura no HTML o elemento que tem name="..." igual à chave do JSON
        campo = pagina.locator(f'[name="{nome}"]')

        if campo.count() == 0:
            print(f"[AVISO] Campo '{nome}' não existe no formulário. Pulando.")
            continue

        # Caixas de seleção (<select>) usam select_option; os outros usam fill
        tag = campo.evaluate("elemento => elemento.tagName")
        if tag == "SELECT":
            campo.select_option(valor)
        else:
            campo.fill(valor)

        print(f"[OK] {nome}: {valor}")

    # 5. Conferir e fechar ----------------------------------------------------
    # O script NÃO clica em "Salvar": quem confere e envia é você.
    input("\nConfira o formulário no navegador e pressione Enter para fechar...")
    navegador.close()
