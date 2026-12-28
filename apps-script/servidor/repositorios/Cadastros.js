/** Cadastros com nome e ativo (abas `instrumentos_referenciais` e `papeis_trabalho`) e a aba `usuarios`. */

/** Repositório de um cadastro com nome e ativo; `tipo` (chave de VINCULOS) diz onde ficam as associações que
 * impedem a exclusão. */
function repoNomeAtivo(tabela, tipo) {
    const paraObjeto = (l) => ({ id: l.id, nome: l.nome, ativo: Boolean(l.ativo) });
    return {
        /** Na sequência de cadastro. */
        listar() {
            return ordenarPor(Banco.todos(tabela), (l) => l.id).map(paraObjeto);
        },
        buscarPorId(id) {
            const linha = Banco.buscar(tabela, id);
            return linha ? paraObjeto(linha) : null;
        },
        inserir(nome, ativo) {
            return Banco.inserir(tabela, { nome, ativo: Number(ativo) });
        },
        atualizar(id, nome, ativo) {
            Banco.atualizar(tabela, id, { nome, ativo: Number(ativo) });
        },
        /** false se o item está associado a atividades avaliadas. */
        excluir(id) {
            const { tabela: vinculos, coluna } = VINCULOS[tipo];
            if (Banco.onde(vinculos, (v) => v[coluna] === id).length) return false;
            Banco.excluir(tabela, (l) => l.id === id);
            return true;
        },
    };
}

const RepoInstrumentos = repoNomeAtivo("instrumentos_referenciais", "instrumentos");
// Na sequência de cadastro, que é a sequência do trabalho de auditoria
const RepoPapeis = repoNomeAtivo("papeis_trabalho", "papeis");

// Perfis de acesso (eram a tabela `perfis`). As permissões de cada um ficam em admin/Permissoes.js
const PERFIS = { 1: "Administrador", 2: "Auditoria" };

// Um usuário pode ter mais de um perfil: a coluna `perfis` guarda os ids separados por vírgula ("1,2")
function lerPerfis(texto) {
    const ids = String(texto ?? "").split(/[^0-9]+/).filter(Boolean).map(Number).filter((id) => PERFIS[id]);
    return [...new Set(ids)].sort((a, b) => a - b);
}

function textoPerfis(ids) {
    return [...new Set(ids)].sort((a, b) => a - b).join(",");
}

const RepoUsuarios = {
    _paraObjeto(u) {
        const perfis = lerPerfis(u.perfis);
        return {
            id: u.id, usuario: u.usuario, email: u.email, data_cadastro: u.data_cadastro,
            ultimo_acesso: u.ultimo_acesso, perfis, perfil: perfis.map((id) => PERFIS[id]).join(", "),
        };
    },

    listar() {
        return ordenarPor(Banco.todos("usuarios"), (u) => u.usuario).map(RepoUsuarios._paraObjeto);
    },

    buscarPorId(id) {
        const linha = Banco.buscar("usuarios", id);
        return linha ? RepoUsuarios._paraObjeto(linha) : null;
    },

    buscarPorEmail(email) {
        const procurado = normalizarEmail(email);
        const linha = Banco.todos("usuarios").find((u) => normalizarEmail(u.email) === procurado);
        return linha ? RepoUsuarios._paraObjeto(linha) : null;
    },

    /** null se o e-mail já estiver cadastrado. */
    inserir(usuario, email, perfis, dataCadastro) {
        if (RepoUsuarios.buscarPorEmail(email)) return null;
        return Banco.inserir("usuarios", { usuario, email, perfis: textoPerfis(perfis), data_cadastro: dataCadastro, ultimo_acesso: null });
    },

    /** Altera o nome e os perfis (o e-mail não muda). false se o id não existe. */
    atualizar(id, usuario, perfis) {
        return Banco.atualizar("usuarios", id, { usuario, perfis: textoPerfis(perfis) });
    },

    registrarAcesso(id, momento) {
        Banco.atualizar("usuarios", id, { ultimo_acesso: momento });
    },

    /** Exclui o usuário; as respostas que ele gravou ficam, sem o autor. false se o id não existe. */
    excluir(id) {
        if (!Banco.buscar("usuarios", id)) return false;
        for (const r of Banco.onde("avaliacoes_ae", (r) => r.usuario_id === id)) Banco.atualizar("avaliacoes_ae", r.id, { usuario_id: null });
        Banco.excluir("usuarios", (u) => u.id === id);
        return true;
    },
};
