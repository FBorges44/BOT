// Um clique no ícone = o robô percorre as telas cadastradas no campos.js:
//   reconhece a tela -> preenche -> clica em Continuar -> espera a próxima tela.
// Para em qualquer problema, numa tela que não está cadastrada (fim do fluxo)
// ou quando você clica no ícone de novo.
//
// O andamento aparece num aviso no canto da página e no ícone:
//   "▶"      rodando
//   "3/3"    verde: chegou ao fim
//   "!"      laranja/vermelho: parou; o aviso na página diz o motivo

importScripts("campos.js");

const TELAS = self.LAUDO_TELAS;
const TITULOS = TELAS.map((t) => t.titulo);
const CHAVES = TELAS.flatMap((t) => t.campos.map((c) => c.chave));
const VERDE = "#1a7f37", LARANJA = "#c25e00", VERMELHO = "#b00020", AZUL = "#005ca9";

const rodando = new Set(); // abas onde o robô está trabalhando
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

function badge(tabId, texto, cor) {
  chrome.action.setBadgeText({ tabId, text: texto });
  chrome.action.setBadgeBackgroundColor({ tabId, color: cor });
}

// Executa __laudo.<acao>(...args) na aba (em todos os frames) e devolve a
// primeira resposta que não seja null. Devolve undefined se a página estiver
// carregando ou não der para acessar.
async function naPagina(tabId, acao, ...args) {
  const alvo = { tabId, allFrames: true };
  try {
    await chrome.scripting.executeScript({ target: alvo, files: ["preencher.js"] });
    const respostas = await chrome.scripting.executeScript({
      target: alvo,
      func: (a, xs) => window.__laudo[a](...xs),
      args: [acao, args],
    });
    if (acao === "preencher") return respostas.flatMap((r) => r.result || []);
    return respostas.map((r) => r.result).find((r) => r !== null && r !== undefined) ?? null;
  } catch {
    return undefined;
  }
}

const avisar = (tabId, texto, cor) => naPagina(tabId, "aviso", texto, cor);

// Espera a tela mudar depois do Continuar.
// soCadastrada: só aceita uma tela que está no campos.js (usado na espera do
// código por SMS, que pode ter uma tela própria no meio do caminho).
async function esperarOutraTela(tabId, tituloAtual, ms, soCadastrada) {
  for (const fim = Date.now() + ms; Date.now() < fim; await pausa(700)) {
    if (!rodando.has(tabId)) return false;
    const t = await naPagina(tabId, "tela", TITULOS);
    if (t && t.titulo !== tituloAtual && (t.titulo || !soCadastrada)) return true;
  }
  return false;
}

async function automatizar(aba) {
  const tabId = aba.id;

  // Clicou de novo enquanto roda = parar
  if (rodando.has(tabId)) {
    rodando.delete(tabId);
    return;
  }

  const salvos = await chrome.storage.local.get(CHAVES);
  const dados = Object.fromEntries(Object.entries(salvos).filter(([, v]) => v !== "" && v !== null && v !== undefined));
  // Respostas salvas pela versão anterior como true/false viram o texto da opção
  for (const c of TELAS.flatMap((t) => t.campos)) {
    if (c.tipo === "escolha" && typeof dados[c.chave] === "boolean") dados[c.chave] = c.opcoes[dados[c.chave] ? 0 : 1];
  }
  if (Object.keys(dados).length === 0) {
    chrome.runtime.openOptionsPage();
    return;
  }

  rodando.add(tabId);
  badge(tabId, "▶", AZUL);
  const feitas = [];
  let fim = null; // [texto, cor] do aviso final

  try {
    while (!fim) {
      if (!rodando.has(tabId)) { fim = ["Parado por você.", LARANJA]; break; }

      const t = await naPagina(tabId, "tela", TITULOS);
      if (t === undefined) { fim = ["Não consegui acessar esta aba. Recarregue a página e clique de novo.", VERMELHO]; break; }

      // Tela que não está cadastrada: é o fim do fluxo
      if (!t || !t.titulo) {
        const onde = t && t.cabecalho ? `"${t.cabecalho}"` : "esta tela";
        fim = feitas.length
          ? [`✔ Pronto! Preenchi ${feitas.length} tela(s): ${feitas.join(" → ")}.\nCheguei em ${onde}.`, VERDE]
          : [`Esta tela (${onde}) não está cadastrada. Abra a primeira tela da simulação (Seus dados pessoais) e clique de novo.`, LARANJA];
        break;
      }
      if (feitas.includes(t.titulo)) {
        fim = [`A tela "${t.titulo}" apareceu de novo. Confira a página.`, LARANJA];
        break;
      }

      const tela = TELAS.find((x) => x.titulo === t.titulo);
      await avisar(tabId, `Preenchendo "${tela.titulo}"...\n(clique no ícone de novo para parar)`, AZUL);

      const resultados = await naPagina(tabId, "preencher", tela.campos, dados);
      const problemas = [];
      for (const c of tela.campos) {
        if (!(c.chave in dados) && c.tipo !== "marcar") continue;
        const r = (resultados || []).find((x) => x.chave === c.chave);
        if (!r) problemas.push(`${c.rotulo || c.texto || c.pergunta}: não encontrado nesta tela`);
        else if (!r.ok) problemas.push(r.texto);
      }
      if (problemas.length) {
        fim = [`Parei em "${tela.titulo}" antes do Continuar:\n• ${problemas.join("\n• ")}`, LARANJA];
        break;
      }
      if (!rodando.has(tabId)) { fim = ["Parado por você.", LARANJA]; break; }

      const c = await naPagina(tabId, "continuar");
      if (!c || !c.ok) {
        fim = [`Parei em "${tela.titulo}": ${c ? c.texto : "não achei o botão Continuar"}.`, LARANJA];
        break;
      }
      feitas.push(tela.titulo);

      if (tela.aguardarCodigo) {
        await avisar(tabId, "📱 A CAIXA mandou um código por SMS para o cliente.\n" +
          "Digite o código na página e confirme.\nO robô continua sozinho depois.\n\n" +
          "Se apareceu um erro na página em vez do código, clique no ícone para parar.", AZUL);
      }
      const mudou = await esperarOutraTela(tabId, tela.titulo, tela.aguardarCodigo ? 10 * 60000 : 30000, tela.aguardarCodigo);
      if (!mudou && rodando.has(tabId)) {
        fim = [`Cliquei em Continuar em "${tela.titulo}", mas a tela não avançou.\nVeja a mensagem na página.`, LARANJA];
      }
    }
  } finally {
    rodando.delete(tabId);
  }

  const [texto, cor] = fim;
  await avisar(tabId, texto, cor);
  badge(tabId, cor === VERDE ? `${feitas.length}/${TELAS.length}` : "!", cor);
  chrome.action.setTitle({ tabId, title: "Laudo.AI\n" + texto });
}

chrome.action.onClicked.addListener(automatizar);
