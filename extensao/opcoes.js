// Página de Opções: monta o formulário a partir do campos.js (uma seção por
// tela) e guarda os dados no próprio Chrome (chrome.storage.local, só neste computador).

const TELAS = self.LAUDO_TELAS;
const CAMPOS = TELAS.flatMap((t) => t.campos);
const caixa = document.getElementById("campos");
const aviso = (t) => { document.getElementById("aviso").textContent = t; };

function criar(tag, props = {}, filhos = []) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...filhos);
  return el;
}

function exemplo(c) {
  if (c.tipo === "dinheiro") return "200.000,00";
  return c.exemplo || c.placeholder || "";
}

// Monta uma seção por tela
for (const tela of TELAS) {
  caixa.append(criar("h2", { textContent: tela.titulo }));
  for (const c of tela.campos) {
    if (c.tipo === "escolha") {
      const lista = criar("select", { id: c.chave }, [
        criar("option", { value: "", textContent: "(não responder)" }),
        ...c.opcoes.map((o) => criar("option", { value: o, textContent: o })),
      ]);
      caixa.append(criar("label", {}, [c.pergunta, lista]));
    } else if (c.tipo === "marcar") {
      caixa.append(criar("label", { className: "marcar" }, [criar("input", { id: c.chave, type: "checkbox" }), c.pergunta]));
    } else {
      caixa.append(criar("label", {}, [c.rotulo, criar("input", { id: c.chave, placeholder: exemplo(c) })]));
    }
  }
}

async function carregar() {
  const d = await chrome.storage.local.get(CAMPOS.map((c) => c.chave));
  for (const c of CAMPOS) {
    const el = document.getElementById(c.chave);
    if (c.tipo === "marcar") el.checked = d[c.chave] === true;
    else if (c.tipo === "escolha" && typeof d[c.chave] === "boolean") el.value = c.opcoes[d[c.chave] ? 0 : 1];
    else el.value = d[c.chave] ?? "";
  }
}

document.getElementById("salvar").addEventListener("click", async () => {
  const d = {};
  for (const c of CAMPOS) {
    const el = document.getElementById(c.chave);
    d[c.chave] = c.tipo === "marcar" ? (el.checked || null) : el.value.trim();
  }
  await chrome.storage.local.set(d);
  aviso("✔ Dados salvos. Abra a primeira tela da simulação (Seus dados pessoais) e clique no ícone da extensão.");
});

document.getElementById("limpar").addEventListener("click", async () => {
  await chrome.storage.local.clear();
  await carregar();
  aviso("Dados apagados.");
});

carregar();
