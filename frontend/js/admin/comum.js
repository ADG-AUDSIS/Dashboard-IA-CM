// Recursos compartilhados pelas telas da área administrativa.

// Avisos em toast (canto superior direito), visíveis mesmo com a página rolada.
// Erros ficam mais tempo na tela e são anunciados com prioridade pelos leitores de tela.
const areaAvisos = document.getElementById("avisos");
const TIPOS_AVISO = {
    sucesso: { classe: "text-bg-success", icone: "check-circle", atraso: 4000, papel: "status", anuncio: "polite" },
    erro: { classe: "text-bg-danger", icone: "exclamation-triangle", atraso: 8000, papel: "alert", anuncio: "assertive" },
};

function avisar(texto, tipo) {
    const { classe, icone, atraso, papel, anuncio } = TIPOS_AVISO[tipo];
    const toast = document.createElement("div");
    toast.className = `toast align-items-center border-0 ${classe}`;
    toast.setAttribute("role", papel);
    toast.setAttribute("aria-live", anuncio);
    toast.setAttribute("aria-atomic", "true");
    const linha = document.createElement("div");
    linha.className = "d-flex";
    const corpo = document.createElement("div");
    corpo.className = "toast-body";
    const simbolo = document.createElement("i");
    simbolo.className = `bi bi-${icone} me-2`;
    simbolo.setAttribute("aria-hidden", "true");
    corpo.append(simbolo, texto);
    const fechar = document.createElement("button");
    fechar.type = "button";
    fechar.className = "btn-close btn-close-white me-2 m-auto";
    fechar.dataset.bsDismiss = "toast";
    fechar.setAttribute("aria-label", "Fechar");
    linha.append(corpo, fechar);
    toast.appendChild(linha);
    areaAvisos.appendChild(toast);
    toast.addEventListener("hidden.bs.toast", () => toast.remove());
    new bootstrap.Toast(toast, { delay: atraso }).show();
}

export function sucesso(texto) {
    avisar(texto, "sucesso");
}

export function erro(texto) {
    avisar(texto, "erro");
}

// Mostra o erro em um aviso e repassa a falha para interromper quem chamou.
// (O login é da conta Google; não há sessão do sistema para expirar.)
export async function chamar(promessa) {
    try {
        return await promessa;
    } catch (falha) {
        erro(falha.message);
        throw falha;
    }
}

// Confirmação com modal do Bootstrap; resolve true se o usuário confirmar.
// Por padrão o botão é de exclusão; outras confirmações informam o texto e a cor do botão.
const elementoModal = document.getElementById("modal-confirmar");
const modalConfirmar = new bootstrap.Modal(elementoModal);

export function confirmar(texto, { botao = "Excluir", classe = "btn-danger" } = {}) {
    document.getElementById("modal-confirmar-texto").textContent = texto;
    const botaoOk = document.getElementById("modal-confirmar-ok");
    botaoOk.textContent = botao;
    botaoOk.className = `btn ${classe}`;
    return new Promise((resolver) => {
        let confirmado = false;
        botaoOk.onclick = () => {
            confirmado = true;
            modalConfirmar.hide();
        };
        elementoModal.addEventListener("hidden.bs.modal", () => resolver(confirmado), { once: true });
        modalConfirmar.show();
    });
}
