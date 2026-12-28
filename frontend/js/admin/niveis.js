// Aba Níveis do ano de referência (com as metas do nível no ano).
import { api } from "../comum/api.js";
import { criarBotao, criarCelula, criarSelo, esconder, linhaVazia, mostrar } from "../comum/ui.js";
import { chamar, confirmar, sucesso } from "./comum.js";

const formNivel = document.getElementById("form-nivel");
const nivelId = document.getElementById("nivel-id");
const nivelNome = document.getElementById("nivel-nome");
const nivelOrdem = document.getElementById("nivel-ordem");
const nivelMetaExistencia = document.getElementById("nivel-meta-existencia");
const nivelMetaInstitucionalizacao = document.getElementById("nivel-meta-institucionalizacao");
const nivelAtivo = document.getElementById("nivel-ativo");
const nivelSalvar = document.getElementById("nivel-salvar");
const nivelCancelar = document.getElementById("nivel-cancelar");
const tabelaNiveis = document.getElementById("tabela-niveis");
let anoId = null;

const url = (sufixo = "") => `/api/admin/anos/${anoId}/niveis${sufixo}`;
const meta = (campo) => (campo.value === "" ? null : Number(campo.value));
const formatarMeta = (valor) => (valor === null ? "—" : `${valor.toLocaleString("pt-BR")}%`);

function limparFormNivel() {
    formNivel.reset();
    nivelId.value = "";
    nivelSalvar.textContent = "Adicionar";
    esconder(nivelCancelar);
}

function editarNivel(nivel) {
    nivelId.value = nivel.id;
    nivelNome.value = nivel.nome;
    nivelOrdem.value = nivel.ordem;
    nivelMetaExistencia.value = nivel.meta_existencia ?? "";
    nivelMetaInstitucionalizacao.value = nivel.meta_institucionalizacao ?? "";
    nivelAtivo.checked = nivel.ativo;
    nivelSalvar.textContent = "Salvar";
    mostrar(nivelCancelar);
    nivelNome.focus();
}

async function listarNiveis() {
    const niveis = await chamar(api.get(url()));
    tabelaNiveis.replaceChildren();
    if (niveis.length === 0) return linhaVazia(tabelaNiveis, 6, "Nenhum nível cadastrado neste ano.");

    for (const nivel of niveis) {
        const tr = document.createElement("tr");
        tr.append(
            criarCelula(nivel.ordem),
            criarCelula(nivel.nome),
            criarCelula(formatarMeta(nivel.meta_existencia), "text-end"),
            criarCelula(formatarMeta(nivel.meta_institucionalizacao), "text-end"),
            criarCelula(criarSelo(nivel.ativo)),
            criarCelula(criarAcoes(nivel), "acoes"),
        );
        tabelaNiveis.appendChild(tr);
    }
}

function criarAcoes(nivel) {
    const acoes = document.createElement("span");
    acoes.append(
        criarBotao("Editar", "btn-outline-primary", () => editarNivel(nivel), "pencil"),
        criarBotao(nivel.ativo ? "Desativar" : "Ativar", "btn-outline-secondary", async () => {
            const { id, ...dados } = nivel;
            await chamar(api.put(url(`/${id}`), { ...dados, ativo: !nivel.ativo }));
            await listarNiveis();
        }, nivel.ativo ? "toggle-off" : "toggle-on"),
        criarBotao("Excluir", "btn-outline-danger", async () => {
            if (!(await confirmar(`Excluir o nível "${nivel.nome}"?`))) return;
            await chamar(api.delete(url(`/${nivel.id}`)));
            sucesso("Nível excluído.");
            await listarNiveis();
        }, "trash"),
    );
    return acoes;
}

// Chamada pela tela Ano de referência ao abrir a aba ou trocar de ano
export async function carregarNiveis(ano) {
    if (ano !== anoId) {
        anoId = ano;
        limparFormNivel();
    }
    await listarNiveis();
}

export function iniciarNiveis() {
    formNivel.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const dados = {
            nome: nivelNome.value.trim(),
            ordem: nivelOrdem.value === "" ? null : Number(nivelOrdem.value),
            ativo: nivelAtivo.checked,
            meta_existencia: meta(nivelMetaExistencia),
            meta_institucionalizacao: meta(nivelMetaInstitucionalizacao),
        };
        if (nivelId.value) {
            await chamar(api.put(url(`/${nivelId.value}`), dados));
            sucesso("Nível atualizado.");
        } else {
            await chamar(api.post(url(), dados));
            sucesso("Nível cadastrado.");
        }
        limparFormNivel();
        await listarNiveis();
    });
    nivelCancelar.addEventListener("click", limparFormNivel);
}
