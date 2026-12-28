// Ponto de entrada da área administrativa: confirma a sessão e inicia as telas que o perfil pode usar.
// Quem tem mais de um perfil escolhe com qual entrar (e pode trocar depois pelo menu do usuário).
import { api } from "../comum/api.js";
import { esconder, mostrar } from "../comum/ui.js";
import { iniciarAnos } from "./anos.js";
import { iniciarAvaliar } from "./avaliar.js";
import { iniciarCadastroNomeAtivo } from "./cadastro_nome_ativo.js";
import { chamar } from "./comum.js";
import { iniciarMenu } from "./menu.js";
import { iniciarUsuarios } from "./usuarios.js";

const usuarioLogado = await chamar(api.get("/api/auth/sessao"));
document.getElementById("usuario-nome").textContent = usuarioLogado.usuario;
document.getElementById("usuario-email").textContent = usuarioLogado.email;

// Cada tela é iniciada uma vez só, na primeira vez que um perfil com acesso a ela é escolhido
const TELAS = {
    avaliar: () => iniciarAvaliar(),
    anos: () => iniciarAnos(),
    instrumentos: () => iniciarCadastroNomeAtivo({
        secao: "instrumentos", prefixo: "instrumento", url: "/api/admin/instrumentos",
        rotulo: "Instrumento referencial", vazio: "Nenhum instrumento referencial cadastrado.",
    }),
    papeis: () => iniciarCadastroNomeAtivo({
        secao: "papeis", prefixo: "papel", url: "/api/admin/papeis",
        rotulo: "Papel de trabalho", vazio: "Nenhum papel de trabalho cadastrado.",
    }),
    usuarios: () => iniciarUsuarios(usuarioLogado),
};
const iniciadas = new Set();

const escolhaPerfil = document.getElementById("escolha-perfil");
const areaTrabalho = document.getElementById("area-trabalho");
const botaoMenu = document.getElementById("botao-menu");

async function entrarComo(perfil) {
    document.getElementById("usuario-perfil").textContent = perfil.nome;
    esconder(escolhaPerfil);
    mostrar(areaTrabalho);
    botaoMenu.classList.remove("d-none");
    // Esconder é só conveniência: o servidor recusa o que os perfis do usuário não podem fazer.
    const pode = (permissao) => perfil.permissoes.includes(permissao);
    iniciarMenu(pode);
    mostrar(document.getElementById("conteudo"));
    const novas = Object.keys(TELAS).filter((tela) => pode(tela) && !iniciadas.has(tela));
    for (const tela of novas) iniciadas.add(tela);
    await Promise.all(novas.map((tela) => TELAS[tela]()));
}

function escolherPerfil() {
    esconder(areaTrabalho);
    botaoMenu.classList.add("d-none");
    document.getElementById("usuario-perfil").textContent = "";
    mostrar(escolhaPerfil);
}

const { perfis } = usuarioLogado;
if (perfis.length > 1) {
    for (const perfil of perfis) {
        const coluna = escolhaPerfil.querySelector(`[data-perfil="${perfil.id}"]`);
        if (!coluna) continue;
        mostrar(coluna);
        coluna.querySelector("button").addEventListener("click", () => entrarComo(perfil));
    }
    mostrar(document.getElementById("trocar-perfil-item"));
    mostrar(document.getElementById("trocar-perfil-botao"));
    document.getElementById("trocar-perfil").addEventListener("click", escolherPerfil);
    escolherPerfil();
} else {
    await entrarComo(perfis[0] ?? { nome: "", permissoes: [] });
}
