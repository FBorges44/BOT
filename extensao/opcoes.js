// Página de configuração: guarda os dados do cliente no próprio Chrome
// (chrome.storage.local, só neste computador).

const TEXTOS = ["cpf", "data_nascimento", "telefone_celular", "renda_bruta_mensal"];
const PERGUNTAS = ["fgts_3_anos_ou_mais", "mais_de_um_comprador"];
const aviso = (t) => { document.getElementById("aviso").textContent = t; };

async function carregar() {
  const d = await chrome.storage.local.get([...TEXTOS, ...PERGUNTAS]);
  for (const id of TEXTOS) document.getElementById(id).value = d[id] || "";
  for (const id of PERGUNTAS) {
    document.getElementById(id).value = d[id] === true ? "sim" : d[id] === false ? "nao" : "";
  }
}

document.getElementById("salvar").addEventListener("click", async () => {
  const d = {};
  for (const id of TEXTOS) d[id] = document.getElementById(id).value.trim();
  for (const id of PERGUNTAS) {
    const v = document.getElementById(id).value;
    d[id] = v === "" ? null : v === "sim";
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
