// Popup da extensão: lê o que você digitou e manda preencher a aba aberta.
// Os dados NÃO são guardados: fecham junto com o popup.

const TEXTOS = ["cpf", "data_nascimento", "telefone_celular", "renda_bruta_mensal"];
const PERGUNTAS = ["fgts_3_anos_ou_mais", "mais_de_um_comprador"];

function lerDados() {
  const dados = {};
  for (const id of TEXTOS) {
    const v = document.getElementById(id).value.trim();
    if (v) dados[id] = v;
  }
  for (const id of PERGUNTAS) {
    const v = document.getElementById(id).value;
    if (v) dados[id] = v === "sim";
  }
  return dados;
}

function mostrar(linhas) {
  const lista = document.getElementById("resultado");
  lista.innerHTML = "";
  for (const [classe, texto] of linhas) {
    const li = document.createElement("li");
    li.className = classe;
    li.textContent = texto;
    lista.appendChild(li);
  }
}

document.getElementById("preencher").addEventListener("click", async () => {
  const dados = lerDados();
  if (Object.keys(dados).length === 0) return mostrar([["erro", "Preencha pelo menos um campo."]]);

  const [aba] = await chrome.tabs.query({ active: true, currentWindow: true });
  const alvo = { tabId: aba.id, allFrames: true };
  try {
    await chrome.scripting.executeScript({ target: alvo, files: ["preencher.js"] });
    const respostas = await chrome.scripting.executeScript({
      target: alvo,
      func: (d) => window.__laudoPreencher(d),
      args: [dados],
    });

    const resultados = respostas.flatMap((r) => r.result || []);
    const achados = new Set(resultados.map((r) => r.chave));
    const linhas = resultados.map((r) => [r.ok ? "ok" : "erro", (r.ok ? "✔ " : "⚠ ") + r.texto]);
    for (const chave of Object.keys(dados)) {
      if (!achados.has(chave)) linhas.push(["erro", `⚠ ${chave}: não encontrei nesta tela`]);
    }
    mostrar(linhas);

    const li = document.createElement("li");
    li.className = "lembrete";
    li.textContent = "Agora é com você: confira, marque \"Autorizo a CAIXA...\" e clique em Continuar.";
    document.getElementById("resultado").appendChild(li);
  } catch (erro) {
    mostrar([["erro", "Não consegui acessar esta aba: " + erro.message]]);
  }
});
