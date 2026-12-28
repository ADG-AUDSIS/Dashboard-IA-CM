/**
 * Perfis de acesso e o que cada um pode fazer na área administrativa.
 *
 * Para um novo cadastro: crie a constante da permissão, inclua-a nos perfis que podem usá-la e informe a
 * permissão nas rotas (campo `permissao`).
 */

// Mesmos ids de PERFIS (repositorios/Cadastros.js)
const ADMINISTRADOR = 1;
const AUDITORIA = 2;

// Cada permissão libera uma tela inteira (consulta e manutenção); o nome é o mesmo da seção no frontend
const GERENCIAR_USUARIOS = "usuarios";
// Ano de referência com a sua estrutura: níveis (e metas), elementos, KPAs e atividades essenciais
const GERENCIAR_ANOS = "anos";
const GERENCIAR_INSTRUMENTOS = "instrumentos";
const GERENCIAR_PAPEIS = "papeis";
const AVALIAR_ATIVIDADES = "avaliar";

function permissoesDoPerfil(idPerfil) {
    const porPerfil = {
        [ADMINISTRADOR]: [GERENCIAR_USUARIOS, GERENCIAR_ANOS, GERENCIAR_INSTRUMENTOS, GERENCIAR_PAPEIS],
        [AUDITORIA]: [AVALIAR_ATIVIDADES],
    };
    return porPerfil[idPerfil] ?? [];
}

/** Soma das permissões de todos os perfis do usuário. */
function permissoesDoUsuario(usuario) {
    return new Set(usuario.perfis.flatMap(permissoesDoPerfil));
}

/**
 * Usuário que abriu a área administrativa. O Google já autenticou a pessoa (implantação restrita ao domínio da
 * organização); aqui só conferimos se o e-mail está cadastrado na aba `usuarios`.
 */
function usuarioAtual() {
    const email = normalizarEmail(Session.getActiveUser().getEmail());
    const usuario = email ? RepoUsuarios.buscarPorEmail(email) : null;
    if (!usuario) throw new ErroHttp(401, "Seu e-mail não está cadastrado na área administrativa.");
    return usuario;
}

/** Contexto das rotas administrativas: identifica o usuário e recusa (403) quem não tem a permissão da rota. */
function contextoAdmin(rota) {
    const usuario = usuarioAtual();
    // O perfil escolhido na tela só organiza o menu: aqui vale tudo o que os perfis do usuário permitem
    if (rota.permissao && !permissoesDoUsuario(usuario).has(rota.permissao)) {
        throw new ErroHttp(403, "Seu perfil não tem permissão para esta operação.");
    }
    return { usuario };
}
