// Cadastro de usuários da área administrativa. Um usuário pode ter os dois perfis (Administrador e Auditoria).
import { api } from "../comum/api.js";
import { criarBotao, criarCelula, esconder, formatarDataHora, mostrar } from "../comum/ui.js";
import { chamar, confirmar, erro, sucesso } from "./comum.js";

const formUsuario = document.getElementById("form-usuario");
const tabelaUsuarios = document.getElementById("tabela-usuarios");
const campoId = document.getElementById("usuario-id");
const campoNome = document.getElementById("usuario-nome-novo");
const campoEmail = document.getElementById("usuario-email-novo");
const caixasPerfil = [...formUsuario.querySelectorAll('input[name="usuario-perfil"]')];
const botaoSalvar = document.getElementById("usuario-salvar");
const botaoCancelar = document.getElementById("usuario-cancelar");
let emailLogado = null;

function limpar() {
    formUsuario.reset();
    campoId.value = "";
    campoEmail.readOnly = false;
    botaoSalvar.textContent = "Adicionar";
    esconder(botaoCancelar);
}

// O e-mail identifica o login no Google e não muda; para trocar, exclua e cadastre de novo
function editar(usuario) {
    campoId.value = usuario.id;
    campoNome.value = usuario.usuario;
    campoEmail.value = usuario.email;
    campoEmail.readOnly = true;
    for (const caixa of caixasPerfil) caixa.checked = usuario.perfis.includes(Number(caixa.value));
    botaoSalvar.textContent = "Salvar";
    mostrar(botaoCancelar);
    campoNome.focus();
}

function criarAcoes(usuario) {
    const acoes = document.createElement("span");
    acoes.appendChild(criarBotao("Editar", "btn-outline-primary", () => editar(usuario), "pencil"));
    if (usuario.email === emailLogado) {
        const voce = document.createElement("span");
        voce.className = "badge text-bg-light border ms-1";
        voce.textContent = "você";
        acoes.appendChild(voce);
    } else {
        acoes.appendChild(criarBotao("Excluir", "btn-outline-danger", async () => {
            if (!(await confirmar(`Remover o usuário ${usuario.email}?`))) return;
            await chamar(api.delete(`/api/admin/usuarios/${usuario.id}`));
            sucesso("Usuário removido.");
            await carregarUsuarios();
        }, "trash"));
    }
    return acoes;
}

async function carregarUsuarios() {
    const usuarios = await chamar(api.get("/api/admin/usuarios"));
    tabelaUsuarios.replaceChildren();
    for (const usuario of usuarios) {
        const tr = document.createElement("tr");
        tr.append(
            criarCelula(usuario.id),
            criarCelula(usuario.usuario),
            criarCelula(usuario.email),
            criarCelula(usuario.perfil),
            criarCelula(formatarDataHora(usuario.data_cadastro)),
            criarCelula(usuario.ultimo_acesso ? formatarDataHora(usuario.ultimo_acesso) : "Nunca acessou"),
            criarCelula(criarAcoes(usuario), "acoes"),
        );
        tabelaUsuarios.appendChild(tr);
    }
}

export async function iniciarUsuarios(usuarioLogado) {
    emailLogado = usuarioLogado.email;
    formUsuario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const perfis = caixasPerfil.filter((caixa) => caixa.checked).map((caixa) => Number(caixa.value));
        if (perfis.length === 0) return erro("Marque pelo menos um perfil.");
        const dados = { usuario: campoNome.value.trim(), perfis };
        if (campoId.value) {
            await chamar(api.put(`/api/admin/usuarios/${campoId.value}`, dados));
            sucesso("Usuário atualizado.");
        } else {
            await chamar(api.post("/api/admin/usuarios", { ...dados, email: campoEmail.value.trim() }));
            sucesso("Usuário cadastrado.");
        }
        limpar();
        await carregarUsuarios();
    });
    botaoCancelar.addEventListener("click", limpar);
    await carregarUsuarios();
}
