"""
Lista os campos da tela aberta, para você montar o dados.json.

Como usar:
  1. Coloque o endereço do sistema em configuracao.py
  2. python listar_campos.py
  3. Faça login, abra a tela do formulário e pressione Enter
  4. Abra o arquivo campos_encontrados.json gerado nesta pasta

O script lê só os NOMES dos campos, nunca os valores digitados.
"""

import json

from playwright.sync_api import sync_playwright

from navegador import PASTA, abrir

# Código que roda dentro da página e coleta as informações de cada campo
LER_CAMPOS = """
() => [...document.querySelectorAll('input, select, textarea')]
  .filter(e => e.name && !['hidden', 'submit', 'button', 'password'].includes(e.type))
  .map(e => {
    // Procura o texto do campo: <label for="id">, ou o <label> logo antes do campo
    let label = e.id ? document.querySelector(`label[for="${e.id}"]`) : null;
    if (!label && e.previousElementSibling && e.previousElementSibling.tagName === 'LABEL') label = e.previousElementSibling;
    return {
      name: e.name,
      tipo: e.tagName === 'SELECT' ? 'select' : e.type,
      rotulo: (label ? label.innerText : (e.title || e.placeholder || '')).trim(),
      opcoes: e.tagName === 'SELECT' ? [...e.options].map(o => o.text.trim()).filter(t => t) : [],
    };
  })
"""

with sync_playwright() as p:
    navegador, pagina = abrir(p)

    campos = []
    for frame in pagina.frames:          # inclui campos dentro de frames
        campos += frame.evaluate(LER_CAMPOS)

    print(f"\n{len(campos)} campos encontrados:\n")
    for c in campos:
        extra = f"  opções: {c['opcoes']}" if c["opcoes"] else ""
        print(f"  {c['name']:<30} {c['tipo']:<10} {c['rotulo']}{extra}")

    # Modelo pronto do dados.json: é só preencher os valores
    modelo = {c["name"]: "" for c in campos}
    with open(PASTA / "campos_encontrados.json", "w", encoding="utf-8") as arquivo:
        json.dump(modelo, arquivo, ensure_ascii=False, indent=2)

    print("\nModelo salvo em campos_encontrados.json.")
    print("Copie para dados.json, preencha os valores e rode: python preencher.py")
    navegador.close()
