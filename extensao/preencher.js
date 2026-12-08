// Roda DENTRO da página da CAIXA (e de cada frame dela).
// Define window.__laudoPreencher(dados), que preenche o que encontrar nesta
// página e devolve uma lista de resultados para o popup mostrar.
//
// NÃO marca "Autorizo a CAIXA..." e NÃO clica em "Continuar".

(() => {
  const CAMPOS_TEXTO = [
    // [chave, placeholder na tela, rótulo na tela, tipo]
    ["cpf",                "000.000.000-00",  "CPF",                "digitos"],
    ["data_nascimento",    "DD/MM/AAAA",      "Data de nascimento", "data"],
    ["telefone_celular",   "(00) 00000-0000", "Telefone celular",   "digitos"],
    ["renda_bruta_mensal", "R$ 0,00",         "Renda bruta mensal", "dinheiro"],
  ];
  const PERGUNTAS = [
    // [chave, texto do sim, texto do não]
    ["fgts_3_anos_ou_mais",  "Sim, tenho 3 anos ou mais", "Não, tenho menos de 3 anos"],
    ["mais_de_um_comprador", "Sim, tenho!",               "Não, só eu"],
  ];

  const soDigitos = (t) => String(t).replace(/\D/g, "");
  const normal = (t) => (t || "").replace(/\s+/g, " ").trim();
  const visivel = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));

  // "3.500,00" / "3500" / "3500,5"  ->  "350000" / "350000" / "350050"
  function digitosDinheiro(valor) {
    let t = String(valor).trim();
    if (!t.includes(",")) t += ",00";
    const i = t.lastIndexOf(",");
    return soDigitos(t.slice(0, i)) + (soDigitos(t.slice(i + 1)) + "00").slice(0, 2);
  }

  // ---------- achar os elementos ----------
  function acharCampo(placeholder, rotulo) {
    // 1) pelo texto de exemplo dentro do campo
    for (const el of document.querySelectorAll("input[placeholder]")) {
      if (normal(el.placeholder) === placeholder && visivel(el)) return el;
    }
    // 2) pelo rótulo: aria-label ou <label> ligado ao campo
    for (const el of document.querySelectorAll("input")) {
      const textos = [el.getAttribute("aria-label"), ...[...(el.labels || [])].map((l) => l.innerText)];
      if (textos.some((t) => normal(t).replace(/\s*\*$/, "") === rotulo) && visivel(el)) return el;
    }
    // 3) pelo texto escrito perto do campo (ex.: "CPF *" em cima dele)
    for (const el of document.querySelectorAll("label, span, p, div, strong")) {
      if (el.children.length > 2) continue;
      if (normal(el.innerText).replace(/\s*\*$/, "") !== rotulo) continue;
      let caixa = el.parentElement;
      for (let n = 0; caixa && n < 3; n++, caixa = caixa.parentElement) {
        const campos = [...caixa.querySelectorAll("input")].filter(visivel);
        if (campos.length === 1) return campos[0];
      }
    }
    return null;
  }

  function acharOpcao(texto) {
    // o elemento mais "de dentro" que tem exatamente esse texto
    let achado = null;
    for (const el of document.querySelectorAll("body *")) {
      if (normal(el.innerText) === texto && visivel(el)) achado = el;
    }
    return achado;
  }

  // ---------- ações ----------
  function apagar(campo) {
    campo.focus();
    campo.select();
    if (!document.execCommand("delete")) definirValor(campo, "");
  }

  // Muda o valor de um jeito que React/Angular/Vue percebem
  function definirValor(campo, valor) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(campo, valor);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  }

  // Digita caractere por caractere, como uma pessoa (funciona com máscaras)
  function digitar(campo, texto) {
    apagar(campo);
    for (const c of texto) {
      const antes = campo.value;
      campo.dispatchEvent(new KeyboardEvent("keydown", { key: c, bubbles: true }));
      if (!document.execCommand("insertText", false, c) || campo.value === antes) {
        definirValor(campo, campo.value + c);
      }
      campo.dispatchEvent(new KeyboardEvent("keyup", { key: c, bubbles: true }));
    }
    campo.dispatchEvent(new Event("change", { bubbles: true }));
    campo.blur(); // muitos sites só validam ao sair do campo
  }

  function preencherTexto([chave, placeholder, rotulo, tipo], valor) {
    const campo = acharCampo(placeholder, rotulo);
    if (!campo) return null; // não está neste frame
    const esperado = tipo === "dinheiro" ? digitosDinheiro(valor) : soDigitos(valor);

    if (campo.type === "date") {
      definirValor(campo, `${esperado.slice(4, 8)}-${esperado.slice(2, 4)}-${esperado.slice(0, 2)}`);
      campo.dispatchEvent(new Event("change", { bubbles: true }));
      return { ok: true, texto: `${rotulo}: ${campo.value}` };
    }
    digitar(campo, esperado);
    const ok = soDigitos(campo.value) === esperado;
    return ok
      ? { ok, texto: `${rotulo}: ${campo.value}` }
      : { ok, texto: `${rotulo}: ficou "${campo.value}", confira` };
  }

  function responder([chave, sim, nao], valor) {
    const texto = valor ? sim : nao;
    const opcao = acharOpcao(texto);
    if (!opcao) return null;
    const clicavel = opcao.closest("label, button, [role=radio], [role=button]") || opcao;
    clicavel.click();
    const radio = clicavel.querySelector("input[type=radio]") ||
      (clicavel.matches("label") && clicavel.control) || null;
    if (radio && !radio.checked) return { ok: false, texto: `${texto}: cliquei, mas não marcou, confira` };
    return { ok: true, texto };
  }

  window.__laudoPreencher = (dados) => {
    const resultados = [];
    for (const campo of CAMPOS_TEXTO) {
      const valor = dados[campo[0]];
      if (valor === undefined || valor === "") continue;
      const r = preencherTexto(campo, valor);
      if (r) resultados.push({ chave: campo[0], ...r });
    }
    for (const pergunta of PERGUNTAS) {
      const valor = dados[pergunta[0]];
      if (valor === undefined || valor === null) continue;
      const r = responder(pergunta, valor);
      if (r) resultados.push({ chave: pergunta[0], ...r });
    }
    return resultados;
  };
})();
