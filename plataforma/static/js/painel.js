const form = document.getElementById("formDados");
const botao = document.getElementById("botaoPreencher");
const caixaResultado = document.getElementById("resultado");

function limparErros() {
    form.querySelectorAll(".form-group").forEach((grupo) => {
        grupo.classList.remove("com-erro");
        grupo.querySelector(".erro-campo").textContent = "";
    });
}

function mostrarErros(erros) {
    Object.entries(erros || {}).forEach(([id, msg]) => {
        const grupo = form.querySelector(`[data-campo="${CSS.escape(id)}"]`);
        if (!grupo) return;
        grupo.classList.add("com-erro");
        grupo.querySelector(".erro-campo").textContent = msg;
    });
}

function coletarDados() {
    const dados = {};
    form.querySelectorAll("input[name], select[name], textarea[name]").forEach((el) => {
        if (el.type === "hidden") return;
        dados[el.name] = el.type === "checkbox" ? el.checked : el.value.trim();
    });
    return dados;
}

function validarNoNavegador(dados) {
    const erros = {};
    form.querySelectorAll("[required]").forEach((el) => {
        if (!dados[el.name]) erros[el.name] = "Campo obrigatório";
    });
    return erros;
}

function mostrarResultado(resp) {
    caixaResultado.className = "resultado " + (resp.sucesso ? "ok" : "falha");
    caixaResultado.replaceChildren();

    const titulo = document.createElement("strong");
    titulo.textContent = resp.mensagem || (resp.sucesso ? "Concluído." : "Erro.");
    caixaResultado.appendChild(titulo);

    if (resp.campos) {
        const lista = document.createElement("ul");
        Object.values(resp.campos).forEach((c) => {
            const item = document.createElement("li");
            const ok = c.preenchido && c.conferido;
            item.className = ok ? "ok-campo" : "falha-campo";
            item.textContent = ok ? c.rotulo : `${c.rotulo}: ${c.erro}`;
            lista.appendChild(item);
        });
        caixaResultado.appendChild(lista);
    }

    if (resp.captura) {
        const img = document.createElement("img");
        img.src = resp.captura + "?t=" + Date.now();
        img.alt = "Captura da página após o preenchimento";
        img.className = "captura";
        // Sem tela remota (modo de teste), a captura ocupa o painel da direita.
        const semTela = document.querySelector(".sem-tela");
        if (semTela) {
            semTela.classList.remove("sem-tela");
            semTela.classList.add("com-captura");
            semTela.replaceChildren(img);
        } else {
            caixaResultado.appendChild(img);
        }
    }
}

form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    limparErros();

    const dados = coletarDados();
    const errosLocais = validarNoNavegador(dados);
    if (Object.keys(errosLocais).length) {
        mostrarErros(errosLocais);
        mostrarResultado({ sucesso: false, mensagem: "Preencha os campos obrigatórios." });
        return;
    }

    botao.disabled = true;
    botao.textContent = "Preenchendo...";
    try {
        const resposta = await fetch("/api/preencher", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", "X-CSRF-Token": form.dataset.csrf },
            body: JSON.stringify(dados),
        });
        if (resposta.status === 401) {
            window.location.href = "/login";
            return;
        }
        const corpo = await resposta.json();
        mostrarErros(corpo.erros);
        mostrarResultado(corpo);
    } catch (erro) {
        mostrarResultado({ sucesso: false, mensagem: "Falha de comunicação com a plataforma. Tente novamente." });
    } finally {
        botao.disabled = false;
        botao.textContent = "Preencher primeira página";
    }
});

// ---------- Mapeamento de campos ----------
const botaoMapear = document.getElementById("botaoMapear");
const statusMapa = document.getElementById("statusMapa");
const baixarMapa = document.getElementById("baixarMapa");
const previaMapa = document.getElementById("previaMapa");

botaoMapear.addEventListener("click", async () => {
    botaoMapear.disabled = true;
    statusMapa.className = "mensagem";
    statusMapa.textContent = "Lendo a página...";
    try {
        const resposta = await fetch("/api/mapear", {
            method: "POST",
            credentials: "same-origin",
            headers: { "X-CSRF-Token": form.dataset.csrf },
        });
        if (resposta.status === 401) { window.location.href = "/login"; return; }
        const corpo = await resposta.json();
        statusMapa.textContent = corpo.mensagem;
        if (!corpo.sucesso) { statusMapa.className = "mensagem erro"; return; }
        const texto = JSON.stringify(corpo.mapa, null, 2);
        previaMapa.textContent = texto;
        previaMapa.hidden = false;
        baixarMapa.href = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
        baixarMapa.hidden = false;
    } catch (erro) {
        statusMapa.className = "mensagem erro";
        statusMapa.textContent = "Falha de comunicação com a plataforma.";
    } finally {
        botaoMapear.disabled = false;
    }
});
