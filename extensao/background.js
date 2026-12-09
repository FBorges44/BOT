// Um clique no ícone da extensão = preenche a tela aberta com os dados salvos.
// O resultado aparece no próprio ícone:
//   "6/6" verde    -> tudo preenchido
//   "4/6" laranja  -> algo ficou faltando (passe o mouse no ícone para ver)
//   "!"   vermelho -> não deu para acessar a aba
// Se ainda não há dados salvos, abre a página de Opções.

importScripts("campos.js");

const CHAVES = [...self.LAUDO_CAMPOS.textos, ...self.LAUDO_CAMPOS.perguntas].map((c) => c.chave);

function badge(tabId, texto, cor, titulo) {
  chrome.action.setBadgeText({ tabId, text: texto });
  chrome.action.setBadgeBackgroundColor({ tabId, color: cor });
  chrome.action.setTitle({ tabId, title: titulo });
}

async function preencherAba(aba) {
  const salvos = await chrome.storage.local.get(CHAVES);
  const dados = Object.fromEntries(
    Object.entries(salvos).filter(([, v]) => v !== "" && v !== null && v !== undefined)
  );
  if (Object.keys(dados).length === 0) {
    chrome.runtime.openOptionsPage();
    return;
  }

  const alvo = { tabId: aba.id, allFrames: true };
  try {
    await chrome.scripting.executeScript({ target: alvo, files: ["campos.js", "preencher.js"] });
    const respostas = await chrome.scripting.executeScript({
      target: alvo,
      func: (d) => window.__laudoPreencher(d),
      args: [dados],
    });

    const resultados = respostas.flatMap((r) => r.result || []);
    const chaves = Object.keys(dados);
    const certos = chaves.filter((c) => resultados.some((r) => r.chave === c && r.ok));

    const linhas = resultados.map((r) => (r.ok ? "✔ " : "⚠ ") + r.texto);
    for (const c of chaves) {
      if (!resultados.some((r) => r.chave === c)) linhas.push(`⚠ ${c}: não encontrado nesta tela`);
    }
    linhas.push("", "Agora: confira, marque \"Autorizo a CAIXA...\" e clique em Continuar.");

    const tudoCerto = certos.length === chaves.length;
    badge(aba.id, `${certos.length}/${chaves.length}`, tudoCerto ? "#1a7f37" : "#e07b00", linhas.join("\n"));
  } catch (erro) {
    badge(aba.id, "!", "#b00020", "Não consegui acessar esta aba: " + erro.message);
  }
}

chrome.action.onClicked.addListener(preencherAba);
