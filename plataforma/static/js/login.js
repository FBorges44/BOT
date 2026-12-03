const campoSenha = document.getElementById("senha");
const botaoMostrar = document.getElementById("mostrarSenha");

botaoMostrar.addEventListener("click", () => {
    const oculto = campoSenha.type === "password";
    campoSenha.type = oculto ? "text" : "password";
    botaoMostrar.textContent = oculto ? "Ocultar" : "Mostrar";
});
