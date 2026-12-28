// Utilitários de interface (classes do Bootstrap)
const CLASSES_ALERTA = { info: "alert-info", sucesso: "alert-success", erro: "alert-danger" };

export function mostrarMensagem(elemento, texto, tipo = "info") {
    elemento.textContent = texto;
    elemento.className = `alert ${CLASSES_ALERTA[tipo]}`;
}

export function mostrar(elemento) {
    elemento.classList.remove("d-none");
}

export function esconder(elemento) {
    elemento.classList.add("d-none");
}

export function criarCelula(conteudo, classe) {
    const td = document.createElement("td");
    if (conteudo instanceof Node) td.appendChild(conteudo);
    else td.textContent = conteudo ?? "";
    if (classe) td.className = classe;
    return td;
}

export function criarBotao(texto, classe, aoClicar, icone) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = `btn btn-sm ${classe}`;
    if (icone) {
        const i = document.createElement("i");
        i.className = `bi bi-${icone} me-1`;
        botao.appendChild(i);
    }
    botao.append(texto);
    botao.addEventListener("click", aoClicar);
    return botao;
}

export function criarSelo(ativo) {
    const span = document.createElement("span");
    span.className = `badge rounded-pill ${ativo ? "text-bg-success" : "text-bg-secondary"}`;
    span.textContent = ativo ? "Ativo" : "Inativo";
    return span;
}

// Datas chegam da API em epoch (segundos)
export function formatarDataHora(epoch) {
    return new Date(epoch * 1000).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export function linhaVazia(tbody, colunas, texto) {
    const tr = document.createElement("tr");
    const td = criarCelula(texto, "text-center text-body-secondary py-4");
    td.colSpan = colunas;
    tr.appendChild(td);
    tbody.appendChild(tr);
}
