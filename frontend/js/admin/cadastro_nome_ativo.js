// Tela de cadastro com apenas nome e ativo (instrumentos referenciais, papéis de trabalho).
// Os elementos seguem o padrão de ids: form-<prefixo>, <prefixo>-id, <prefixo>-nome, <prefixo>-ativo,
// <prefixo>-salvar, <prefixo>-cancelar e a tabela tabela-<secao>.
import { api } from "../comum/api.js";
import { criarBotao, criarCelula, criarSelo, esconder, linhaVazia, mostrar } from "../comum/ui.js";
import { chamar, confirmar, sucesso } from "./comum.js";

/**
 * @param {object} config
 * @param {string} config.secao    nome da seção/permissão (ex.: "papeis")
 * @param {string} config.prefixo  prefixo dos ids do formulário (ex.: "papel")
 * @param {string} config.url      rota da API (ex.: "/api/admin/papeis")
 * @param {string} config.rotulo   nome do registro nas mensagens (ex.: "Papel de trabalho")
 * @param {boolean} config.feminino concordância das mensagens ("cadastrada" / "cadastrado")
 * @param {string} config.vazio    texto da tabela sem registros
 */
export async function iniciarCadastroNomeAtivo({ secao, prefixo, url, rotulo, feminino = false, vazio }) {
    const form = document.getElementById(`form-${prefixo}`);
    const campoId = document.getElementById(`${prefixo}-id`);
    const campoNome = document.getElementById(`${prefixo}-nome`);
    const campoAtivo = document.getElementById(`${prefixo}-ativo`);
    const botaoSalvar = document.getElementById(`${prefixo}-salvar`);
    const botaoCancelar = document.getElementById(`${prefixo}-cancelar`);
    const tabela = document.getElementById(`tabela-${secao}`);
    const o = feminino ? "a" : "o";

    function limpar() {
        form.reset();
        campoId.value = "";
        botaoSalvar.textContent = "Adicionar";
        esconder(botaoCancelar);
    }

    function editar(registro) {
        campoId.value = registro.id;
        campoNome.value = registro.nome;
        campoAtivo.checked = registro.ativo;
        botaoSalvar.textContent = "Salvar";
        mostrar(botaoCancelar);
        campoNome.focus();
    }

    function criarAcoes(registro) {
        const acoes = document.createElement("span");
        acoes.append(
            criarBotao("Editar", "btn-outline-primary", () => editar(registro), "pencil"),
            criarBotao(registro.ativo ? "Desativar" : "Ativar", "btn-outline-secondary", async () => {
                await chamar(api.put(`${url}/${registro.id}`, { nome: registro.nome, ativo: !registro.ativo }));
                await carregar();
            }, registro.ativo ? "toggle-off" : "toggle-on"),
            criarBotao("Excluir", "btn-outline-danger", async () => {
                if (!(await confirmar(`Excluir "${registro.nome}"?`))) return;
                await chamar(api.delete(`${url}/${registro.id}`));
                sucesso(`${rotulo} excluíd${o}.`);
                await carregar();
            }, "trash"),
        );
        return acoes;
    }

    async function carregar() {
        const registros = await chamar(api.get(url));
        tabela.replaceChildren();
        if (registros.length === 0) return linhaVazia(tabela, 3, vazio);
        for (const registro of registros) {
            const tr = document.createElement("tr");
            tr.append(
                criarCelula(registro.nome),
                criarCelula(criarSelo(registro.ativo)),
                criarCelula(criarAcoes(registro), "acoes"),
            );
            tabela.appendChild(tr);
        }
    }

    form.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const dados = { nome: campoNome.value.trim(), ativo: campoAtivo.checked };
        if (campoId.value) {
            await chamar(api.put(`${url}/${campoId.value}`, dados));
            sucesso(`${rotulo} atualizad${o}.`);
        } else {
            await chamar(api.post(url, dados));
            sucesso(`${rotulo} cadastrad${o}.`);
        }
        limpar();
        await carregar();
    });
    botaoCancelar.addEventListener("click", limpar);
    await carregar();
}
