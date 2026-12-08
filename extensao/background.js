// Um clique no ícone da extensão = preenche a tela aberta com os dados salvos.
// O resultado aparece no próprio ícone:
//   "6/6" verde   -> tudo preenchido
//   "4/6" laranja -> algo ficou faltando (confira a tela)
//   "!"   vermelho -> não deu para acessar a aba
// Se ainda não há dados salvos, abre a página de configuração.

const ITENS = ["cpf", "data_nascimento", "telefone_celular", "renda_bruta_mensal",
               "fgts_3_anos_ou_mais", "mais_de_um_comprador"];

function badge(tabId, texto, cor, titulo) {
  chrome.action.setBadgeText({ tabId, text: texto });
  chrome.action.setBadgeBackgroundColor({ tabId, color: cor });
  chrome.action.setTitle({ tabId, title: titulo });
}

async function preencherAba(aba) {
  const salvos = await chrome.storage.local.get(ITENS);
  const dados = Object.fromEntries(
    Object.entries(salvos).filter(([, v]) => v !== "" && v !== null && v !== undefined)
  );
  if (Object.keys(dados).length === 0) {
    chrome.runtime.openOptionsPage();
    return;
  }

  const alvo = { tabId: aba.id, allFrames: true };
  try {
    await chrome.scripting.executeScript({ target: alvo, files: ["preencher.js"] });
    const respostas = await chrome.scripting.executeScript({
      target: alvo,
      func: (d) => window.__laudoPreencher(d),
      args: [dados],
    });

    const resultados = respostas.flatMap((r) => r.result || []);
    const ok = resultados.filter((r) => r.ok);
    const total = Object.keys(dados).length;
    const faltou = Object.keys(dados).filter((c) => !ok.some((r) => r.chave === c));

    const linhas = resultados.map((r) => (r.ok ? "✔ " : "⚠ ") + r.texto);
    for (const c of faltou) if (!resultados.some((r) => r.chave === c)) linhas.push(`⚠ ${c}: não encontrado`);
    linhas.push("", "Agora: confira, marque \"Autorizo a CAIXA...\" e clique em Continuar.");

    badge(aba.id, `${ok.length}/${total}`, faltou.length ? "#e07b00" : "#1a7f37", linhas.join("\n"));
  } catch (erro) {
    badge(aba.id, "!", "#b00020", "Não consegui acessar esta aba: " + erro.message);
  }
}

chrome.action.onClicked.addListener(preencherAba);
