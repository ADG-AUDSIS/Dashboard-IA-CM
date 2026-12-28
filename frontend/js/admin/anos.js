// Ano de referência: escolhe o ano, cria (copiando a estrutura de outro) ou exclui, e mantém a estrutura do ano
// nas abas Níveis, Elementos, KPAs e Atividades essenciais.
import { api } from "../comum/api.js";
import { esconder, mostrar } from "../comum/ui.js";
import { carregarAtividades, iniciarAtividades } from "./atividades_essenciais.js";
import { chamar, confirmar, sucesso } from "./comum.js";
import { carregarElementos, iniciarElementos } from "./elementos.js";
import { carregarKpas, iniciarKpas } from "./kpas.js";
import { carregarNiveis, iniciarNiveis } from "./niveis.js";

const selectAno = document.getElementById("ano-selecionado");
const botaoExcluir = document.getElementById("ano-excluir");
const botaoAtivo = document.getElementById("ano-ativo");
const avisoInativo = document.getElementById("ano-inativo");
const avisoVazio = document.getElementById("ano-vazio");
const estrutura = document.getElementById("ano-estrutura");
const elementoModal = document.getElementById("modal-ano");
const modalAno = new bootstrap.Modal(elementoModal);
const formAno = document.getElementById("form-ano");
const novoAno = document.getElementById("ano-novo-ano");
const copiarDe = document.getElementById("ano-novo-copiar");

// Aba -> função que carrega o conteúdo dela para o ano escolhido
const ABAS = {
    "aba-niveis": carregarNiveis,
    "aba-elementos": carregarElementos,
    "aba-kpas": carregarKpas,
    "aba-atividades": carregarAtividades,
};
let anos = [];

const anoEscolhido = () => anos.find((a) => String(a.id) === selectAno.value);
const rotuloAno = (a) => (a.ativo ? String(a.ano) : `${a.ano} (inativo)`);

// Botão Ativar/Desativar e aviso conforme o ano escolhido
function mostrarSituacao() {
    const ano = anoEscolhido();
    const ativo = !ano || ano.ativo;
    botaoAtivo.querySelector("span").textContent = ativo ? "Desativar ano" : "Ativar ano";
    botaoAtivo.querySelector("i").className = `bi bi-${ativo ? "toggle-off" : "toggle-on"} me-1`;
    avisoInativo.classList.toggle("d-none", ativo);
}

// Só a aba visível é carregada; as outras recarregam quando forem abertas (podem depender do que mudou nesta)
async function carregarAba(aba = document.querySelector("#abas-ano .nav-link.active").id) {
    if (selectAno.value) await ABAS[aba](Number(selectAno.value));
}

async function carregarAnos(selecionar) {
    anos = await chamar(api.get("/api/admin/anos"));
    const anterior = selecionar ?? selectAno.value;
    selectAno.replaceChildren(...anos.map((a) => new Option(rotuloAno(a), a.id)));
    if (anos.some((a) => String(a.id) === String(anterior))) selectAno.value = anterior;
    const temAnos = anos.length > 0;
    selectAno.disabled = !temAnos;
    botaoExcluir.disabled = !temAnos;
    botaoAtivo.disabled = !temAnos;
    mostrarSituacao();
    (temAnos ? esconder : mostrar)(avisoVazio);
    (temAnos ? mostrar : esconder)(estrutura);
    await carregarAba();
}

function abrirNovoAno() {
    formAno.reset();
    // Sugere o ano seguinte ao mais recente
    novoAno.value = anos.length ? anos[0].ano + 1 : new Date().getFullYear();
    copiarDe.replaceChildren(
        ...anos.map((a) => new Option(a.ano, a.id)),
        new Option("Nenhum (ano vazio)", ""),
    );
    modalAno.show();
}

export async function iniciarAnos() {
    iniciarNiveis();
    iniciarElementos();
    iniciarKpas();
    iniciarAtividades();
    selectAno.addEventListener("change", () => {
        mostrarSituacao();
        carregarAba();
    });
    botaoAtivo.addEventListener("click", async () => {
        const ano = anoEscolhido();
        if (!ano) return;
        const alterado = await chamar(api.put(`/api/admin/anos/${ano.id}/ativo`, { ativo: !ano.ativo }));
        Object.assign(ano, alterado);
        selectAno.selectedOptions[0].textContent = rotuloAno(ano);
        mostrarSituacao();
        sucesso(ano.ativo ? `Ano ${ano.ano} ativado: volta a aparecer na área pública.`
            : `Ano ${ano.ano} desativado: não aparece mais na área pública.`);
    });
    for (const aba of Object.keys(ABAS)) {
        document.getElementById(aba).addEventListener("shown.bs.tab", () => carregarAba(aba));
    }
    document.getElementById("ano-novo").addEventListener("click", abrirNovoAno);
    elementoModal.addEventListener("shown.bs.modal", () => novoAno.focus());
    formAno.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const criado = await chamar(api.post("/api/admin/anos", {
            ano: Number(novoAno.value),
            copiar_de: copiarDe.value ? Number(copiarDe.value) : null,
        }));
        modalAno.hide();
        sucesso(`Ano ${criado.ano} criado.`);
        await carregarAnos(criado.id);
    });
    botaoExcluir.addEventListener("click", async () => {
        const ano = anoEscolhido();
        if (!ano) return;
        const texto = `Excluir o ano ${ano.ano} com toda a sua estrutura (níveis, elementos, KPAs e atividades essenciais)?`;
        if (!(await confirmar(texto))) return;
        await chamar(api.delete(`/api/admin/anos/${ano.id}`));
        sucesso(`Ano ${ano.ano} excluído.`);
        await carregarAnos();
    });
    window.addEventListener("hashchange", async () => {
        if (location.hash === "#anos") await carregarAnos();
    });
    await carregarAnos();
}
