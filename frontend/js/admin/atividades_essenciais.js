// Aba Atividades essenciais do ano de referência (cada uma vinculada a uma KPA do ano).
import { api } from "../comum/api.js";
import { criarBotao, criarCelula, criarSelo, esconder, linhaVazia, mostrar } from "../comum/ui.js";
import { chamar, confirmar, sucesso } from "./comum.js";

const formAtividade = document.getElementById("form-atividade");
const atividadeId = document.getElementById("atividade-id");
const atividadeKpa = document.getElementById("atividade-kpa");
const atividadeNome = document.getElementById("atividade-nome");
const atividadeAtivo = document.getElementById("atividade-ativo");
const atividadeSalvar = document.getElementById("atividade-salvar");
const atividadeCancelar = document.getElementById("atividade-cancelar");
const filtroKpa = document.getElementById("atividade-filtro-kpa");
const busca = document.getElementById("atividade-busca");
const contagem = document.getElementById("atividade-contagem");
const tabelaAtividades = document.getElementById("tabela-atividades");
let atividades = [];
let anoId = null;

const url = (sufixo = "") => `/api/admin/anos/${anoId}/atividades${sufixo}`;

function rotuloKpa(kpa) {
    const texto = `${kpa.numero} – ${kpa.nome}`;
    return kpa.ativo ? texto : `${texto} (inativa)`;
}

// Mantém a opção escolhida quando a lista é recarregada.
function preencherSelect(select, kpas, primeira) {
    const selecionado = select.value;
    select.replaceChildren(primeira, ...kpas.map((kpa) => new Option(rotuloKpa(kpa), kpa.id)));
    select.value = selecionado;
    if (!select.value) primeira.selected = true;
}

// KPAs podem mudar na aba delas: recarrega ao abrir esta.
async function carregarOpcoes() {
    const { kpas } = await chamar(api.get(url("/opcoes")));
    const vazio = new Option("Selecione...", "");
    vazio.disabled = true;
    preencherSelect(atividadeKpa, kpas, vazio);
    preencherSelect(filtroKpa, kpas, new Option("Todas as KPAs", ""));
}

function limparFormAtividade() {
    formAtividade.reset();
    atividadeId.value = "";
    atividadeKpa.selectedIndex = 0;
    atividadeSalvar.textContent = "Adicionar";
    esconder(atividadeCancelar);
}

function editarAtividade(atividade) {
    atividadeId.value = atividade.id;
    atividadeKpa.value = atividade.id_kpa;
    atividadeNome.value = atividade.nome;
    atividadeAtivo.checked = atividade.ativo;
    atividadeSalvar.textContent = "Salvar";
    mostrar(atividadeCancelar);
    // A lista é longa: volta ao formulário
    formAtividade.scrollIntoView({ behavior: "smooth", block: "center" });
    atividadeNome.focus({ preventScroll: true });
}

function criarAcoes(atividade) {
    const acoes = document.createElement("span");
    acoes.append(
        criarBotao("Editar", "btn-outline-primary", () => editarAtividade(atividade), "pencil"),
        criarBotao(atividade.ativo ? "Desativar" : "Ativar", "btn-outline-secondary", async () => {
            await chamar(api.put(url(`/${atividade.id}`), {
                id_kpa: atividade.id_kpa, nome: atividade.nome, ativo: !atividade.ativo,
            }));
            await listarAtividades();
        }, atividade.ativo ? "toggle-off" : "toggle-on"),
        criarBotao("Excluir", "btn-outline-danger", async () => {
            if (!(await confirmar(`Excluir a atividade "${atividade.nome}" da KPA ${atividade.kpa_numero}?`))) return;
            await chamar(api.delete(url(`/${atividade.id}`)));
            sucesso("Atividade essencial excluída.");
            await listarAtividades();
        }, "trash"),
    );
    return acoes;
}

function mostrarAtividades() {
    const kpa = filtroKpa.value;
    const termo = busca.value.trim().toLocaleLowerCase("pt-BR");
    const visiveis = atividades.filter((a) =>
        (!kpa || String(a.id_kpa) === kpa) && (!termo || a.nome.toLocaleLowerCase("pt-BR").includes(termo)));

    contagem.textContent = `${visiveis.length} de ${atividades.length}`;
    tabelaAtividades.replaceChildren();
    if (visiveis.length === 0) {
        const texto = atividades.length === 0 ? "Nenhuma atividade essencial cadastrada neste ano." : "Nenhuma atividade encontrada.";
        return linhaVazia(tabelaAtividades, 4, texto);
    }
    for (const atividade of visiveis) {
        const tr = document.createElement("tr");
        const celulaKpa = criarCelula(atividade.kpa_numero);
        celulaKpa.title = atividade.kpa;
        tr.append(
            celulaKpa,
            criarCelula(atividade.nome),
            criarCelula(criarSelo(atividade.ativo)),
            criarCelula(criarAcoes(atividade), "acoes"),
        );
        tabelaAtividades.appendChild(tr);
    }
}

async function listarAtividades() {
    atividades = await chamar(api.get(url()));
    mostrarAtividades();
}

// Chamada pela tela Ano de referência ao abrir a aba ou trocar de ano
export async function carregarAtividades(ano) {
    if (ano !== anoId) {
        anoId = ano;
        limparFormAtividade();
        filtroKpa.value = "";
        busca.value = "";
    }
    await Promise.all([carregarOpcoes(), listarAtividades()]);
}

export function iniciarAtividades() {
    formAtividade.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const dados = {
            id_kpa: Number(atividadeKpa.value),
            nome: atividadeNome.value.trim(),
            ativo: atividadeAtivo.checked,
        };
        if (atividadeId.value) {
            await chamar(api.put(url(`/${atividadeId.value}`), dados));
            sucesso("Atividade essencial atualizada.");
        } else {
            await chamar(api.post(url(), dados));
            sucesso("Atividade essencial cadastrada.");
        }
        limparFormAtividade();
        await listarAtividades();
    });
    atividadeCancelar.addEventListener("click", limparFormAtividade);
    filtroKpa.addEventListener("change", mostrarAtividades);
    busca.addEventListener("input", mostrarAtividades);
}
