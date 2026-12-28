// Aba KPAs do ano de referência (cada uma vinculada a um nível e a um elemento do mesmo ano).
import { api } from "../comum/api.js";
import { criarBotao, criarCelula, criarSelo, esconder, linhaVazia, mostrar } from "../comum/ui.js";
import { chamar, confirmar, sucesso } from "./comum.js";

const formKpa = document.getElementById("form-kpa");
const kpaId = document.getElementById("kpa-id");
const kpaNumero = document.getElementById("kpa-numero");
const kpaNivel = document.getElementById("kpa-nivel");
const kpaElemento = document.getElementById("kpa-elemento");
const kpaNome = document.getElementById("kpa-nome");
const kpaAtivo = document.getElementById("kpa-ativo");
const kpaSalvar = document.getElementById("kpa-salvar");
const kpaCancelar = document.getElementById("kpa-cancelar");
const tabelaKpas = document.getElementById("tabela-kpas");
let anoId = null;

const url = (sufixo = "") => `/api/admin/anos/${anoId}/kpas${sufixo}`;

function preencherSelect(select, itens) {
    const selecionado = select.value;
    const vazio = new Option("Selecione...", "");
    vazio.disabled = true;
    select.replaceChildren(vazio);
    for (const item of itens) {
        select.appendChild(new Option(item.ativo ? item.nome : `${item.nome} (inativo)`, item.id));
    }
    select.value = selecionado;
    if (!select.value) vazio.selected = true;
}

// Níveis e elementos podem mudar nas outras abas: recarrega ao abrir esta.
async function carregarOpcoes() {
    const opcoes = await chamar(api.get(url("/opcoes")));
    preencherSelect(kpaNivel, opcoes.niveis);
    preencherSelect(kpaElemento, opcoes.elementos);
}

function limparFormKpa() {
    formKpa.reset();
    kpaId.value = "";
    kpaNivel.selectedIndex = 0;
    kpaElemento.selectedIndex = 0;
    kpaSalvar.textContent = "Adicionar";
    esconder(kpaCancelar);
}

function editarKpa(kpa) {
    kpaId.value = kpa.id;
    kpaNumero.value = kpa.numero;
    kpaNivel.value = kpa.id_nivel;
    kpaElemento.value = kpa.id_elemento;
    kpaNome.value = kpa.nome;
    kpaAtivo.checked = kpa.ativo;
    kpaSalvar.textContent = "Salvar";
    mostrar(kpaCancelar);
    kpaNome.focus();
}

async function listarKpas() {
    const kpas = await chamar(api.get(url()));
    tabelaKpas.replaceChildren();
    if (kpas.length === 0) return linhaVazia(tabelaKpas, 6, "Nenhuma KPA cadastrada neste ano.");

    for (const kpa of kpas) {
        const tr = document.createElement("tr");
        tr.append(
            criarCelula(kpa.numero),
            criarCelula(kpa.nivel),
            criarCelula(kpa.elemento),
            criarCelula(kpa.nome),
            criarCelula(criarSelo(kpa.ativo)),
            criarCelula(criarAcoes(kpa), "acoes"),
        );
        tabelaKpas.appendChild(tr);
    }
}

function criarAcoes(kpa) {
    const acoes = document.createElement("span");
    acoes.append(
        criarBotao("Editar", "btn-outline-primary", () => editarKpa(kpa), "pencil"),
        criarBotao(kpa.ativo ? "Desativar" : "Ativar", "btn-outline-secondary", async () => {
            await chamar(api.put(url(`/${kpa.id}`), {
                numero: kpa.numero, id_nivel: kpa.id_nivel, id_elemento: kpa.id_elemento, nome: kpa.nome,
                ativo: !kpa.ativo,
            }));
            await listarKpas();
        }, kpa.ativo ? "toggle-off" : "toggle-on"),
        criarBotao("Excluir", "btn-outline-danger", async () => {
            if (!(await confirmar(`Excluir a KPA ${kpa.numero} "${kpa.nome}"?`))) return;
            await chamar(api.delete(url(`/${kpa.id}`)));
            sucesso("KPA excluída.");
            await listarKpas();
        }, "trash"),
    );
    return acoes;
}

// Chamada pela tela Ano de referência ao abrir a aba ou trocar de ano
export async function carregarKpas(ano) {
    if (ano !== anoId) {
        anoId = ano;
        limparFormKpa();
    }
    await Promise.all([carregarOpcoes(), listarKpas()]);
}

export function iniciarKpas() {
    formKpa.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const dados = {
            numero: kpaNumero.value.trim(),
            id_nivel: Number(kpaNivel.value),
            id_elemento: Number(kpaElemento.value),
            nome: kpaNome.value.trim(),
            ativo: kpaAtivo.checked,
        };
        if (kpaId.value) {
            await chamar(api.put(url(`/${kpaId.value}`), dados));
            sucesso("KPA atualizada.");
        } else {
            await chamar(api.post(url(), dados));
            sucesso("KPA cadastrada.");
        }
        limparFormKpa();
        await listarKpas();
    });
    kpaCancelar.addEventListener("click", limparFormKpa);
}
