// Página de Opções: monta o formulário a partir do campos.js e guarda os
// dados do cliente no próprio Chrome (chrome.storage.local, só neste computador).

const { textos: TEXTOS, perguntas: PERGUNTAS } = self.LAUDO_CAMPOS;
const CHAVES = [...TEXTOS, ...PERGUNTAS].map((c) => c.chave);
const caixa = document.getElementById("campos");
const aviso = (t) => { document.getElementById("aviso").textContent = t; };

function criar(tag, props = {}, filhos = []) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...filhos);
  return el;
}

// Monta os campos
for (const c of TEXTOS) {
  const exemplo = c.tipo === "dinheiro" ? "3.500,00" : c.placeholder;
  caixa.append(criar("label", {}, [c.rotulo, criar("input", { id: c.chave, placeholder: exemplo })]));
}
for (const c of PERGUNTAS) {
  const lista = criar("select", { id: c.chave }, [
    criar("option", { value: "", textContent: "(não responder)" }),
    criar("option", { value: "sim", textContent: c.sim }),
    criar("option", { value: "nao", textContent: c.nao }),
  ]);
  caixa.append(criar("label", {}, [c.pergunta, lista]));
}

async function carregar() {
  const d = await chrome.storage.local.get(CHAVES);
  for (const c of TEXTOS) document.getElementById(c.chave).value = d[c.chave] || "";
  for (const c of PERGUNTAS) {
    const v = d[c.chave];
    document.getElementById(c.chave).value = v === true ? "sim" : v === false ? "nao" : "";
  }
}

document.getElementById("salvar").addEventListener("click", async () => {
  const d = {};
  for (const c of TEXTOS) d[c.chave] = document.getElementById(c.chave).value.trim();
  for (const c of PERGUNTAS) {
    const v = document.getElementById(c.chave).value;
    d[c.chave] = v === "" ? null : v === "sim";
  }
  await chrome.storage.local.set(d);
  aviso("✔ Dados salvos. Agora é só clicar no ícone da extensão na tela da CAIXA.");
});

document.getElementById("limpar").addEventListener("click", async () => {
  await chrome.storage.local.clear();
  await carregar();
  aviso("Dados apagados.");
});

carregar();
