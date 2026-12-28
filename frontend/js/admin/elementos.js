// Aba Elementos do ano de referência.
import { api } from "../comum/api.js";
import { criarBotao, criarCelula, criarSelo, esconder, linhaVazia, mostrar } from "../comum/ui.js";
import { chamar, confirmar, sucesso } from "./comum.js";

const formElemento = document.getElementById("form-elemento");
const elementoId = document.getElementById("elemento-id");
const elementoNome = document.getElementById("elemento-nome");
const elementoOrdem = document.getElementById("elemento-ordem");
const elementoAtivo = document.getElementById("elemento-ativo");
const elementoSalvar = document.getElementById("elemento-salvar");
const elementoCancelar = document.getElementById("elemento-cancelar");
const tabelaElementos = document.getElementById("tabela-elementos");
let anoId = null;

const url = (sufixo = "") => `/api/admin/anos/${anoId}/elementos${sufixo}`;

function limparFormElemento() {
    formElemento.reset();
    elementoId.value = "";
    elementoSalvar.textContent = "Adicionar";
    esconder(elementoCancelar);
}

function editarElemento(elemento) {
    elementoId.value = elemento.id;
    elementoNome.value = elemento.nome;
    elementoOrdem.value = elemento.ordem;
    elementoAtivo.checked = elemento.ativo;
    elementoSalvar.textContent = "Salvar";
    mostrar(elementoCancelar);
    elementoNome.focus();
}

async function listarElementos() {
    const elementos = await chamar(api.get(url()));
    tabelaElementos.replaceChildren();
    if (elementos.length === 0) return linhaVazia(tabelaElementos, 4, "Nenhum elemento cadastrado neste ano.");

    for (const elemento of elementos) {
        const tr = document.createElement("tr");
        tr.append(
            criarCelula(elemento.ordem),
            criarCelula(elemento.nome),
            criarCelula(criarSelo(elemento.ativo)),
            criarCelula(criarAcoes(elemento), "acoes"),
        );
        tabelaElementos.appendChild(tr);
    }
}

function criarAcoes(elemento) {
    const acoes = document.createElement("span");
    acoes.append(
        criarBotao("Editar", "btn-outline-primary", () => editarElemento(elemento), "pencil"),
        criarBotao(elemento.ativo ? "Desativar" : "Ativar", "btn-outline-secondary", async () => {
            await chamar(api.put(url(`/${elemento.id}`), {
                nome: elemento.nome, ordem: elemento.ordem, ativo: !elemento.ativo,
            }));
            await listarElementos();
        }, elemento.ativo ? "toggle-off" : "toggle-on"),
        criarBotao("Excluir", "btn-outline-danger", async () => {
            if (!(await confirmar(`Excluir o elemento "${elemento.nome}"?`))) return;
            await chamar(api.delete(url(`/${elemento.id}`)));
            sucesso("Elemento excluído.");
            await listarElementos();
        }, "trash"),
    );
    return acoes;
}

// Chamada pela tela Ano de referência ao abrir a aba ou trocar de ano
export async function carregarElementos(ano) {
    if (ano !== anoId) {
        anoId = ano;
        limparFormElemento();
    }
    await listarElementos();
}

export function iniciarElementos() {
    formElemento.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const dados = {
            nome: elementoNome.value.trim(),
            ordem: elementoOrdem.value === "" ? null : Number(elementoOrdem.value),
            ativo: elementoAtivo.checked,
        };
        if (elementoId.value) {
            await chamar(api.put(url(`/${elementoId.value}`), dados));
            sucesso("Elemento atualizado.");
        } else {
            await chamar(api.post(url(), dados));
            sucesso("Elemento cadastrado.");
        }
        limparFormElemento();
        await listarElementos();
    });
    elementoCancelar.addEventListener("click", limparFormElemento);
}
