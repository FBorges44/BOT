"""
Preenche automaticamente o formulário com os dados do dados.json.

Como funciona:
  1. Lê os dados do arquivo dados.json
  2. Abre o navegador no sistema (ou no formulario.html de teste)
  3. Para cada dado, procura o campo com o mesmo "name" e preenche
  4. Espera você conferir. Quem salva/envia é você.

Para executar:  python preencher.py
"""

import json

from playwright.sync_api import sync_playwright

from navegador import PASTA, abrir, achar_campo

# 1. Ler os dados -------------------------------------------------------------
# Cada chave do dados.json é o "name" de um campo do formulário.
with open(PASTA / "dados.json", encoding="utf-8") as arquivo:
    dados = json.load(arquivo)


with sync_playwright() as p:
    # 2. Abrir o navegador ----------------------------------------------------
    navegador, pagina = abrir(p)

    # 3. Preencher campo por campo --------------------------------------------
    preenchidos = 0
    for nome, valor in dados.items():
        campo = achar_campo(pagina, nome)

        if campo is None:
            print(f"[AVISO] Campo '{nome}' não encontrado nesta tela. Pulando.")
            continue

        tag = campo.evaluate("elemento => elemento.tagName")
        tipo = campo.get_attribute("type")

        if tag == "SELECT":
            campo.select_option(label=valor)          # escolhe pela opção que aparece na tela
        elif tipo in ("checkbox", "radio"):
            campo.set_checked(bool(valor))            # no JSON use true ou false
        else:
            campo.fill(str(valor))

        preenchidos += 1
        print(f"[OK] {nome}: {valor}")

    print(f"\n{preenchidos} de {len(dados)} campos preenchidos.")

    # 4. Conferir e fechar ----------------------------------------------------
    # O robô NÃO clica em salvar/enviar: confira e envie você mesmo.
    input("Confira o formulário no navegador e pressione Enter para fechar...")
    navegador.close()
