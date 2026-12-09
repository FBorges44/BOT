// Roda DENTRO da página da CAIXA (e de cada frame dela), depois do campos.js.
// Define window.__laudoPreencher(dados), que preenche o que encontrar nesta
// página e devolve a lista de resultados.
//
// NÃO marca "Autorizo a CAIXA..." e NÃO clica em "Continuar".

(() => {
  const { textos: CAMPOS_TEXTO, perguntas: PERGUNTAS } = self.LAUDO_CAMPOS;

  const soDigitos = (t) => String(t).replace(/\D/g, "");
  const normal = (t) => (t || "").replace(/\s+/g, " ").trim();
  const semAsterisco = (t) => normal(t).replace(/\s*\*$/, "");
  const visivel = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));

  // "3.500,00" / "3500" / "3500,5"  ->  "350000" / "350000" / "350050"
  function digitosDinheiro(valor) {
    let t = String(valor).trim();
    if (!t.includes(",")) t += ",00";
    const i = t.lastIndexOf(",");
    return soDigitos(t.slice(0, i)) + (soDigitos(t.slice(i + 1)) + "00").slice(0, 2);
  }

  // ---------- achar os elementos ----------
  function acharCampo({ placeholder, rotulo }) {
    // 1) pelo texto de exemplo dentro do campo
    for (const el of document.querySelectorAll("input[placeholder]")) {
      if (normal(el.placeholder) === placeholder && visivel(el)) return el;
    }
    // 2) pelo rótulo: aria-label ou <label> ligado ao campo
    for (const el of document.querySelectorAll("input")) {
      const nomes = [el.getAttribute("aria-label"), ...[...(el.labels || [])].map((l) => l.innerText)];
      if (nomes.some((t) => semAsterisco(t) === rotulo) && visivel(el)) return el;
    }
    // 3) pelo texto escrito perto do campo (ex.: "CPF *" em cima dele)
    for (const el of document.querySelectorAll("label, span, p, div, strong")) {
      if (el.children.length > 2 || semAsterisco(el.innerText) !== rotulo) continue;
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
  // Muda o valor de um jeito que React/Angular/Vue percebem
  function definirValor(campo, valor) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(campo, valor);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  }

  // Digita caractere por caractere, como uma pessoa (funciona com máscaras)
  function digitar(campo, texto) {
    campo.focus();
    campo.select();
    if (!document.execCommand("delete")) definirValor(campo, "");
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

  function preencherTexto(item, valor) {
    const campo = acharCampo(item);
    if (!campo) return null; // não está neste frame
    const esperado =
      item.tipo === "texto" ? String(valor).trim() :
      item.tipo === "dinheiro" ? digitosDinheiro(valor) : soDigitos(valor);
    const naTela = () => (item.tipo === "texto" ? normal(campo.value) : soDigitos(campo.value));

    if (campo.type === "date") {
      definirValor(campo, `${esperado.slice(4, 8)}-${esperado.slice(2, 4)}-${esperado.slice(0, 2)}`);
      campo.dispatchEvent(new Event("change", { bubbles: true }));
      return { ok: true, texto: `${item.rotulo}: ${campo.value}` };
    }
    digitar(campo, esperado);
    return naTela() === normal(esperado)
      ? { ok: true, texto: `${item.rotulo}: ${campo.value}` }
      : { ok: false, texto: `${item.rotulo}: ficou "${campo.value}", confira` };
  }

  function responder(item, valor) {
    const texto = valor ? item.sim : item.nao;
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
    for (const item of CAMPOS_TEXTO) {
      const valor = dados[item.chave];
      if (valor === undefined || valor === null || valor === "") continue;
      const r = preencherTexto(item, valor);
      if (r) resultados.push({ chave: item.chave, ...r });
    }
    for (const item of PERGUNTAS) {
      const valor = dados[item.chave];
      if (valor === undefined || valor === null) continue;
      const r = responder(item, valor);
      if (r) resultados.push({ chave: item.chave, ...r });
    }
    return resultados;
  };
})();
