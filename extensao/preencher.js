// Roda DENTRO da página da CAIXA (e de cada frame dela).
// Não decide nada sozinho: só oferece as ações que o background.js usa.
//   __laudo.tela(titulos)          qual tela cadastrada está aberta
//   __laudo.preencher(campos, d)   preenche os campos da tela
//   __laudo.continuar()            clica em "Continuar"
//   __laudo.aviso(texto, cor)      mostra um aviso no canto da página
// Cada ação devolve null quando "não é neste frame".

(() => {
  // ---------- texto ----------
  const normal = (t) => (t || "").replace(/\s+/g, " ").trim();
  // compara sem diferenciar maiúsculas, acentos, tipos de traço e o "*" do fim
  const chave = (t) => normal(t).replace(/\s*\*$/, "").replace(/[‐-―−]/g, "-")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const igual = (a, b) => chave(a) === chave(b);
  const soDigitos = (t) => String(t).replace(/\D/g, "");
  const visivel = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

  // "3.500,00" / "3500" / "3500,5"  ->  "350000" / "350000" / "350050"
  function digitosDinheiro(valor) {
    let t = String(valor).trim();
    if (!t.includes(",")) t += ",00";
    const i = t.lastIndexOf(",");
    return soDigitos(t.slice(0, i)) + (soDigitos(t.slice(i + 1)) + "00").slice(0, 2);
  }

  // Espera até "teste()" devolver algo (ou o tempo acabar)
  async function esperar(teste, ms = 8000) {
    for (const fim = Date.now() + ms; ; await pausa(200)) {
      const r = teste();
      if (r || Date.now() > fim) return r;
    }
  }

  // ---------- achar elementos ----------
  // Elementos visíveis cujo texto é exatamente "texto" (o mais "de dentro" vem por último)
  function comTexto(texto, raiz = document.body) {
    return [...raiz.querySelectorAll("*")].filter(
      (el) => !["SCRIPT", "STYLE", "OPTION"].includes(el.tagName) && visivel(el) && igual(el.innerText, texto)
    );
  }

  // Acha o controle pelo rótulo: aria-label/<label>, ou subindo a partir do
  // texto do rótulo até o primeiro bloco que tenha UM controle só
  function acharControle(rotulo, seletor) {
    for (const el of document.querySelectorAll(seletor)) {
      const nomes = [el.getAttribute("aria-label"), ...[...(el.labels || [])].map((l) => l.innerText)];
      if (visivel(el) && nomes.some((n) => igual(n, rotulo))) return el;
    }
    for (const texto of comTexto(rotulo).reverse()) {
      let caixa = texto.parentElement;
      for (let n = 0; caixa && n < 4; n++, caixa = caixa.parentElement) {
        const achados = [...caixa.querySelectorAll(seletor)].filter(visivel);
        if (achados.length === 1) return achados[0];
        if (achados.length > 1) break;
      }
    }
    return null;
  }

  function acharCampoTexto(item) {
    if (item.placeholder) {
      for (const el of document.querySelectorAll("input[placeholder]")) {
        if (visivel(el) && igual(el.placeholder, item.placeholder)) return el;
      }
    }
    return acharControle(item.rotulo, "input");
  }

  // Acha a opção "texto" dentro da seção cujo título começa com "secao"
  function acharOpcao(secao, texto) {
    const titulos = [...document.body.querySelectorAll("*")]
      .filter((el) => visivel(el) && chave(el.innerText).startsWith(chave(secao)))
      .sort((a, b) => a.innerText.length - b.innerText.length);
    for (const titulo of titulos.slice(0, 3)) {
      let caixa = titulo.parentElement;
      for (let n = 0; caixa && n < 8; n++, caixa = caixa.parentElement) {
        const opcoes = comTexto(texto, caixa);
        if (opcoes.length) return opcoes[opcoes.length - 1];
      }
    }
    return null;
  }

  // ---------- ações de baixo nível ----------
  function definirValor(campo, valor) {
    const proto = campo instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(campo, valor);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
    campo.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // Digita caractere por caractere, como uma pessoa (funciona com máscaras e React)
  function digitar(campo, texto, sair = true) {
    campo.focus();
    campo.select?.();
    if (!document.execCommand("delete") && campo.value) definirValor(campo, "");
    for (const c of texto) {
      const antes = campo.value;
      campo.dispatchEvent(new KeyboardEvent("keydown", { key: c, bubbles: true }));
      if (!document.execCommand("insertText", false, c) || campo.value === antes) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(campo, campo.value + c);
        campo.dispatchEvent(new Event("input", { bubbles: true }));
      }
      campo.dispatchEvent(new KeyboardEvent("keyup", { key: c, bubbles: true }));
    }
    if (sair) {
      campo.dispatchEvent(new Event("change", { bubbles: true }));
      campo.blur(); // muitos sites só validam ao sair do campo
    }
  }

  function clicar(el) {
    for (const tipo of ["pointerdown", "mousedown", "pointerup", "mouseup"]) {
      el.dispatchEvent(new MouseEvent(tipo, { bubbles: true, cancelable: true, view: window }));
    }
    el.click();
  }

  // ---------- jeitos de escrever num campo ----------
  // Cada site trata a digitação de um jeito (máscaras, campos de data e de
  // dinheiro feitos em React/Angular/MUI...). Por isso o robô tenta vários
  // jeitos, um depois do outro, até o valor certo ficar no campo.
  const SETTER = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;

  function limpar(campo) {
    campo.focus();
    campo.select?.();
    document.execCommand("delete");
    if (campo.value) {
      campo.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", code: "Backspace", keyCode: 8, bubbles: true }));
      SETTER.call(campo, "");
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  function sair(campo) {
    campo.dispatchEvent(new Event("change", { bubbles: true }));
    campo.dispatchEvent(new FocusEvent("blur"));
    campo.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    campo.blur();
  }

  // Jeito 2: eventos de teclado completos (keydown, keypress, keyup). Serve para
  // máscaras que escrevem o valor elas mesmas quando "ouvem" a tecla.
  function teclas(campo, texto) {
    limpar(campo);
    for (const c of texto) {
      const cod = c.charCodeAt(0);
      const opcoes = { key: c, code: /\d/.test(c) ? "Digit" + c : "", keyCode: cod, charCode: cod, which: cod, bubbles: true, cancelable: true };
      const antes = campo.value;
      const segue = campo.dispatchEvent(new KeyboardEvent("keydown", opcoes)) &&
                    campo.dispatchEvent(new KeyboardEvent("keypress", opcoes));
      if (segue && campo.value === antes) {
        SETTER.call(campo, campo.value + c);
        campo.dispatchEvent(new InputEvent("input", { bubbles: true, data: c, inputType: "insertText" }));
      }
      campo.dispatchEvent(new KeyboardEvent("keyup", opcoes));
    }
    sair(campo);
  }

  // Jeito 3: colar o texto inteiro (Ctrl+V). Campos de data "por partes" aceitam bem.
  function colar(campo, texto) {
    limpar(campo);
    const dados = new DataTransfer();
    dados.setData("text/plain", texto);
    const segue = campo.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dados, bubbles: true, cancelable: true }));
    if (segue) document.execCommand("insertText", false, texto);
    sair(campo);
  }

  // Jeito 4: pôr o valor já formatado direto no campo
  function direto(campo, texto) {
    limpar(campo);
    SETTER.call(campo, texto);
    campo.dispatchEvent(new InputEvent("input", { bubbles: true, data: texto, inputType: "insertFromPaste" }));
    sair(campo);
  }

  // ---------- um campo de cada tipo ----------
  async function preencherTexto(item, valor) {
    const campo = acharCampoTexto(item);
    if (!campo) return null;
    const esperado =
      item.tipo === "texto" ? String(valor).trim() :
      item.tipo === "dinheiro" ? digitosDinheiro(valor) : soDigitos(valor);
    // o mesmo valor, já com pontuação (para colar ou pôr direto)
    const formatado =
      item.tipo === "data" ? `${esperado.slice(0, 2)}/${esperado.slice(2, 4)}/${esperado.slice(4, 8)}` :
      item.tipo === "dinheiro" ? Number(esperado.slice(0, -2)).toLocaleString("pt-BR") + "," + esperado.slice(-2) :
      String(valor).trim();

    if (campo.type === "date") {
      definirValor(campo, `${esperado.slice(4, 8)}-${esperado.slice(2, 4)}-${esperado.slice(0, 2)}`);
      return { ok: true, texto: `${item.rotulo}: ${campo.value}` };
    }

    const certo = () => (item.tipo === "texto" ? normal(campo.value) === normal(esperado) : soDigitos(campo.value) === esperado);
    const jeitos = [
      () => digitar(campo, esperado),   // 1: digitar como uma pessoa
      () => teclas(campo, esperado),    // 2: eventos de teclado completos
      () => colar(campo, formatado),    // 3: colar
      () => direto(campo, formatado),   // 4: valor direto
    ];
    for (const jeito of jeitos) {
      jeito();
      await pausa(250); // o site pode reformatar o valor logo depois
      if (certo()) return { ok: true, texto: `${item.rotulo}: ${campo.value}` };
    }
    return { ok: false, texto: `${item.rotulo}: ficou "${campo.value}"` };
  }

  async function escolherNaLista(item, valor) {
    const controle = acharControle(item.rotulo, "select, input, [role=combobox], [aria-haspopup]");
    if (!controle) return null;

    // Lista comum do HTML (<select>): espera as opções carregarem (a Cidade
    // só carrega depois do Estado) e escolhe pelo texto
    if (controle.tagName === "SELECT") {
      const validas = () => [...controle.options].filter((o) => o.value && normal(o.text));
      const opcao = await esperar(() => validas().find((o) => igual(o.text, valor) || igual(o.value, valor)));
      // não achou o valor: escolhe a primeira opção da lista
      const escolhida = opcao || validas()[0];
      if (!escolhida) return { ok: false, texto: `${item.rotulo}: a lista está vazia` };
      definirValor(controle, escolhida.value);
      return { ok: true, texto: `${item.rotulo}: ${escolhida.text.trim()}` + (opcao ? "" : ` (não achei "${valor}", escolhi a primeira)`) };
    }

    // Lista "desenhada" pelo site: abre, digita para filtrar (se der) e clica na opção.
    // Ela pode estar bloqueada carregando (a Cidade, logo depois do Estado):
    // enquanto nenhuma opção aparecer, o robô tenta abrir de novo a cada segundo.
    const bloqueada = () => controle.disabled || controle.getAttribute("aria-disabled") === "true";
    const opcoesVisiveis = () => [...document.querySelectorAll("[role=option], [role=listbox] *, li")].filter(visivel);
    let ultimaTentativa = 0, listaAbertaDesde = 0;
    const opcao = await esperar(() => {
      const certa = opcoesVisiveis().filter((el) => igual(el.innerText, valor));
      if (certa.length) return certa[certa.length - 1];
      if (opcoesVisiveis().length) {
        listaAbertaDesde ||= Date.now();
        if (Date.now() - listaAbertaDesde > 3000) return "desistir"; // a lista abriu e o valor não está nela
      }
      if (!bloqueada() && !opcoesVisiveis().length && Date.now() - ultimaTentativa > 1000) {
        ultimaTentativa = Date.now();
        clicar(controle);
        if (controle.tagName === "INPUT" && !controle.readOnly) digitar(controle, String(valor), false);
      }
      return null;
    }, 12000);
    if (opcao && opcao !== "desistir") {
      clicar(opcao);
      await pausa(300);
      return { ok: true, texto: `${item.rotulo}: ${normal(opcao.innerText)}` };
    }
    // não achou o valor: escolhe a primeira opção da lista
    if (controle.tagName === "INPUT" && !controle.readOnly) limpar(controle);
    if (!opcoesVisiveis().length) clicar(controle);
    const primeira = await esperar(() => opcoesVisiveis().find((el) => normal(el.innerText)), 3000);
    if (!primeira) {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return { ok: false, texto: `${item.rotulo}: a lista não abriu` };
    }
    const nome = normal(primeira.innerText);
    clicar(primeira);
    await pausa(300);
    return { ok: true, texto: `${item.rotulo}: ${nome} (não achei "${valor}", escolhi a primeira)` };
  }

  // O botão de rádio do cartão: sobe a partir do texto até achar UM rádio
  function radioDe(el) {
    for (let caixa = el, n = 0; caixa && n < 5; n++, caixa = caixa.parentElement) {
      const radios = caixa.querySelectorAll("input[type=radio], [role=radio]");
      if (radios.length === 1) return radios[0];
      if (radios.length > 1) return null;
    }
    return null;
  }
  const marcadoRadio = (r) => (r.matches("input") ? r.checked : r.getAttribute("aria-checked") === "true");

  function escolherOpcao(item, valor) {
    // a opção pedida; se ela não existir na tela, a primeira das cadastradas que existir
    let escolhida = valor, opcao = acharOpcao(item.secao, valor);
    for (const outra of item.opcoes || []) {
      if (opcao) break;
      escolhida = outra;
      opcao = acharOpcao(item.secao, outra);
    }
    if (!opcao) return null;
    const nota = escolhida === valor ? "" : ` (não achei "${valor}", escolhi esta)`;
    clicar(opcao.closest("label, button, [role=radio], [role=button], [role=option]") || opcao);
    const radio = radioDe(opcao);
    if (radio && !marcadoRadio(radio)) clicar(radio); // segunda tentativa: no próprio rádio
    if (radio && !marcadoRadio(radio)) return { ok: false, texto: `${escolhida}: cliquei, mas não marcou` };
    return { ok: true, texto: escolhida + nota };
  }

  function marcar(item, valor) {
    const texto = [...document.querySelectorAll("label, span, p, div")]
      .filter((el) => visivel(el) && chave(el.innerText).startsWith(chave(item.texto)))
      .sort((a, b) => a.innerText.length - b.innerText.length)[0];
    if (!texto) return null;
    let caixa = texto, alvo = null;
    for (let n = 0; caixa && n < 4 && !alvo; n++, caixa = caixa.parentElement) {
      alvo = caixa.querySelector("input[type=checkbox], [role=checkbox]");
    }
    if (!alvo) return { ok: false, texto: `"${item.texto}...": não achei a caixa de marcação` };
    const marcado = () => (alvo.matches("input") ? alvo.checked : alvo.getAttribute("aria-checked") === "true");
    // Não autorizado nas Opções: o robô não mexe, só confere se você marcou na página
    if (!valor) {
      return marcado()
        ? { ok: true, texto: `"${item.texto}...": já estava marcado na página` }
        : { ok: false, texto: `"${item.texto}..." não está marcado (desmarcado nas Opções)` };
    }
    if (!marcado()) clicar(alvo);
    return marcado()
      ? { ok: true, texto: `"${item.texto}...": marcado` }
      : { ok: false, texto: `"${item.texto}...": não consegui marcar, confira` };
  }

  // ---------- ações usadas pelo background.js ----------
  // Qual tela cadastrada está aberta? Se nenhuma, devolve o título que há na página.
  //
  // O título é reconhecido pelo TAMANHO DA LETRA (20px ou mais), e não pela
  // tag: o site da CAIXA não usa <h1>. O tamanho também evita confundir com a
  // barra de etapas do topo ("Dados pessoais — Dados do imóvel — Modalidades"),
  // que tem letra pequena.
  function titulosDaPagina() {
    const lista = [];
    for (const el of document.body.querySelectorAll("*")) {
      const t = el.textContent;
      if (!t || t.length > 100 || ["SCRIPT", "STYLE", "OPTION"].includes(el.tagName)) continue;
      if (el.id === "laudo-ai-aviso" || el.closest("#laudo-ai-aviso")) continue;
      const tamanho = parseFloat(getComputedStyle(el).fontSize);
      if (tamanho >= 20 && visivel(el) && normal(el.innerText)) lista.push({ texto: normal(el.innerText), tamanho });
    }
    return lista.sort((a, b) => b.tamanho - a.tamanho);
  }

  function tela(titulos) {
    const grandes = titulosDaPagina();
    for (const t of titulos) if (grandes.some((g) => igual(g.texto, t))) return { titulo: t };
    return grandes.length ? { titulo: null, cabecalho: grandes[0].texto } : null;
  }

  async function preencher(campos, dados) {
    const resultados = [];
    for (const item of campos) {
      const valor = dados[item.chave];
      // campo em branco nas Opções: o robô não mexe (a caixa de marcação ele sempre confere)
      if ((valor === undefined || valor === null || valor === "") && item.tipo !== "marcar") continue;
      let r;
      if (item.tipo === "lista") r = await escolherNaLista(item, valor);
      else if (item.tipo === "escolha") r = escolherOpcao(item, valor);
      else if (item.tipo === "marcar") r = marcar(item, valor);
      else r = await preencherTexto(item, valor);
      if (r) resultados.push({ chave: item.chave, ...r });
      await pausa(250); // dá tempo de a tela reagir (campos que aparecem, listas que carregam)
    }
    return resultados;
  }

  async function continuar() {
    const botao = [...document.querySelectorAll("button, [role=button], input[type=submit], a")]
      .find((b) => visivel(b) && chave(b.innerText || b.value).startsWith("continuar"));
    if (!botao) return null;
    const ativo = await esperar(() => !(botao.disabled || botao.getAttribute("aria-disabled") === "true"), 3000);
    if (!ativo) return { ok: false, texto: "O botão Continuar está desativado: falta algum campo obrigatório" };
    clicar(botao);
    return { ok: true, texto: "Continuar" };
  }

  function aviso(texto, cor = "#005ca9") {
    if (window.top !== window) return null;
    let caixa = document.getElementById("laudo-ai-aviso");
    if (!caixa) {
      caixa = document.createElement("div");
      caixa.id = "laudo-ai-aviso";
      caixa.style.cssText = "position:fixed;top:16px;right:16px;z-index:2147483647;max-width:360px;" +
        "padding:12px 14px;border-radius:8px;color:#fff;font:14px/1.4 Arial,sans-serif;" +
        "box-shadow:0 4px 14px rgba(0,0,0,.25);white-space:pre-line;cursor:pointer";
      caixa.title = "Clique para fechar";
      caixa.onclick = () => caixa.remove();
      document.body.appendChild(caixa);
    }
    caixa.style.background = cor;
    caixa.textContent = "Laudo.AI\n" + texto;
    return true;
  }

  window.__laudo = { tela, preencher, continuar, aviso };
})();
