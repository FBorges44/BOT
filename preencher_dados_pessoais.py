"""
Preenche a tela "Seus dados pessoais" (Simulação completa) da CAIXA.

Diferente do preencher.py, aqui os campos NÃO são achados pelo "name":
essa tela é um site moderno, com campos sem nome fixo e com máscara.
Por isso o robô acha cada campo pelo que aparece na tela:
  - campos de texto  -> pelo texto de exemplo dentro do campo (placeholder),
                        ex.: "000.000.000-00" ou, se não achar, pelo rótulo "CPF"
  - perguntas Sim/Não -> clicando no cartão com o texto da opção

O que o robô NÃO faz (de propósito):
  - não marca "Autorizo a CAIXA a coletar..." (é o consentimento do cliente);
  - não clica em "Continuar" (isso dispara o código por SMS para o cliente).

Para executar:  python preencher_dados_pessoais.py
"""

import json
import re

from playwright.sync_api import sync_playwright

from navegador import PASTA, abrir

# Campos de texto: (chave no JSON, placeholder na tela, rótulo na tela, tipo de máscara)
CAMPOS_TEXTO = [
    ("cpf",                "000.000.000-00",  "CPF",                "digitos"),
    ("data_nascimento",    "DD/MM/AAAA",      "Data de nascimento", "data"),
    ("telefone_celular",   "(00) 00000-0000", "Telefone celular",   "digitos"),
    ("renda_bruta_mensal", "R$ 0,00",         "Renda bruta mensal", "dinheiro"),
]

# Perguntas de cartão: (chave no JSON, texto do "sim", texto do "não")
PERGUNTAS = [
    ("fgts_3_anos_ou_mais",  "Sim, tenho 3 anos ou mais", "Não, tenho menos de 3 anos"),
    ("mais_de_um_comprador", "Sim, tenho!",               "Não, só eu"),
]


# ---------------------------------------------------------------------------
# Preparar os valores para digitar
# ---------------------------------------------------------------------------
def so_digitos(texto):
    return re.sub(r"\D", "", str(texto))


def digitos_dinheiro(valor):
    """3500 / "3500" / "3.500,00" / 3500.5  ->  "350000" / "350050" (com centavos).

    Campos de dinheiro com máscara preenchem da direita para a esquerda:
    digitar 3 5 0 0 0 0 vira "R$ 3.500,00".
    """
    if isinstance(valor, (int, float)):
        return so_digitos(f"{valor:.2f}")
    texto = str(valor).strip()
    if "," not in texto:
        texto += ",00"
    inteiro, centavos = texto.rsplit(",", 1)
    return so_digitos(inteiro) + (so_digitos(centavos) + "00")[:2]


# ---------------------------------------------------------------------------
# Achar elementos na tela (também dentro de frames)
# ---------------------------------------------------------------------------
def primeiro_visivel(locator):
    for i in range(locator.count()):
        item = locator.nth(i)
        if item.is_visible():
            return item
    return None


def achar_campo_texto(pagina, placeholder, rotulo):
    for frame in pagina.frames:
        for locator in (
            frame.get_by_placeholder(placeholder, exact=True),
            frame.get_by_label(rotulo),
            frame.get_by_role("textbox", name=rotulo),
        ):
            campo = primeiro_visivel(locator)
            if campo:
                return campo
    return None


def achar_opcao(pagina, texto):
    for frame in pagina.frames:
        opcao = primeiro_visivel(frame.get_by_text(texto, exact=True))
        if opcao:
            return frame, opcao
    return None, None


# ---------------------------------------------------------------------------
# Ações
# ---------------------------------------------------------------------------
def digitar(campo, texto):
    """Digita tecla por tecla, como uma pessoa. Funciona com máscaras,
    que costumam estragar quando o texto é colado de uma vez (fill)."""
    campo.click()
    campo.press("Control+a")
    campo.press("Backspace")
    campo.press_sequentially(texto, delay=60)
    campo.press("Tab")  # sai do campo: muitos sites só validam ao sair


def preencher_texto(pagina, chave, placeholder, rotulo, mascara, valor):
    campo = achar_campo_texto(pagina, placeholder, rotulo)
    if campo is None:
        print(f"[AVISO] Campo '{rotulo}' não encontrado nesta tela. Pulando.")
        return False

    if mascara == "dinheiro":
        esperado = digitos_dinheiro(valor)
    else:
        esperado = so_digitos(valor)

    if mascara == "data" and campo.get_attribute("type") == "date":
        # Campo de data "nativo" do navegador: recebe AAAA-MM-DD
        d = esperado
        campo.fill(f"{d[4:8]}-{d[2:4]}-{d[0:2]}")
    else:
        digitar(campo, esperado)

    # Confere o que ficou escrito na tela
    na_tela = campo.input_value()
    if so_digitos(na_tela) == esperado or campo.get_attribute("type") == "date":
        print(f"[OK] {rotulo}: {na_tela}")
        return True
    print(f"[AVISO] {rotulo}: esperado {valor!r}, mas na tela ficou {na_tela!r}. Confira.")
    return False


def responder(pagina, chave, texto_sim, texto_nao, valor):
    texto = texto_sim if valor else texto_nao
    frame, opcao = achar_opcao(pagina, texto)
    if opcao is None:
        print(f"[AVISO] Opção '{texto}' não encontrada nesta tela. Pulando.")
        return False
    opcao.click()

    # Se o site usa um rádio de verdade por trás do cartão, confere se marcou
    radio = frame.get_by_role("radio", name=texto)
    if radio.count() > 0 and not radio.first.is_checked():
        print(f"[AVISO] Cliquei em '{texto}', mas a opção não ficou marcada. Confira.")
        return False
    print(f"[OK] {texto}")
    return True


# ---------------------------------------------------------------------------
# Programa
# ---------------------------------------------------------------------------
with open(PASTA / "dados_pessoais.json", encoding="utf-8") as arquivo:
    dados = json.load(arquivo)

with sync_playwright() as p:
    navegador, pagina = abrir(p, arquivo_treino="formulario_dados_pessoais.html")

    total = ok = 0
    for chave, placeholder, rotulo, mascara in CAMPOS_TEXTO:
        if dados.get(chave) in (None, ""):
            continue
        total += 1
        ok += preencher_texto(pagina, chave, placeholder, rotulo, mascara, dados[chave])

    for chave, texto_sim, texto_nao in PERGUNTAS:
        if chave not in dados:
            continue
        total += 1
        ok += responder(pagina, chave, texto_sim, texto_nao, dados[chave])

    print(f"\n{ok} de {total} itens preenchidos.")
    print("\nFALTA VOCÊ:")
    print("  - conferir os dados na tela;")
    print("  - marcar 'Autorizo a CAIXA...' (consentimento do cliente);")
    print("  - clicar em 'Continuar' (o cliente recebe o código por SMS).")
    input("\nPressione Enter aqui para fechar o navegador...")
    navegador.close()
