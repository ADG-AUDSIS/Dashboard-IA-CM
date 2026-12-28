/**
 * Projeto da área administrativa: implantação restrita à organização ("Qualquer pessoa em <domínio>"), executada
 * como o dono do script. O Google faz o login; o sistema só confere se o e-mail está na aba `usuarios`.
 * Não há mais token por e-mail, cookie de sessão nem expiração por inatividade: quem cuida disso é a conta Google.
 */

function doGet() {
    // A trava só serve para gravar a data do último acesso; se a planilha estiver ocupada, entra sem gravar
    const trava = LockService.getScriptLock();
    const travou = trava.tryLock(5000);
    try {
        let usuario;
        try {
            usuario = usuarioAtual();
        } catch (erro) {
            if (!(erro instanceof ErroHttp)) throw erro;
            return paginaSemAcesso(Session.getActiveUser().getEmail());
        }
        if (travou) {
            RepoUsuarios.registrarAcesso(usuario.id, agora());
            Banco.gravar();
        }
    } finally {
        if (travou) trava.releaseLock();
    }
    return HtmlService.createHtmlOutputFromFile("admin")
        .setTitle("Administração - IA-CM")
        .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function paginaSemAcesso(email) {
    const quem = email
        ? `O e-mail <strong>${escaparHtml(email)}</strong> não está cadastrado na área administrativa.`
        : "Não foi possível identificar a sua conta Google. Entre com a conta da organização.";
    return HtmlService.createHtmlOutput(
        `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">
        <main class="container my-5" style="max-width: 640px">
            <div class="alert alert-warning">
                <h1 class="h5">Acesso não autorizado</h1>
                <p class="mb-0">${quem} Peça a um administrador do sistema para cadastrá-lo.</p>
            </div>
        </main>`,
    )
        .setTitle("Acesso não autorizado - IA-CM")
        .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

/** Chamada pelo frontend (google.script.run.api). */
function api(metodo, url, corpoJson) {
    return executarRota(rotasAdmin(), metodo, url, corpoJson, contextoAdmin);
}

/**
 * Prepara a planilha: cria as abas que faltam (com o cabeçalho) e formata as colunas. Se ainda não houver
 * usuários, cadastra quem executou como Administrador. Execute pelo editor do Apps Script (menu Executar)
 * na primeira instalação e depois de importar dados; pode ser executada de novo sem perder nada.
 */
function instalar() {
    const trava = LockService.getScriptLock();
    trava.waitLock(30000);
    try {
        const criadas = Banco.prepararAbas();
        console.log(criadas.length ? `Abas criadas: ${criadas.join(", ")}.` : "Todas as abas já existiam.");
        if (Banco.todos("usuarios").length === 0) {
            const email = normalizarEmail(Session.getEffectiveUser().getEmail());
            RepoUsuarios.inserir("Administrador", email, [ADMINISTRADOR], agora());
            Banco.gravar();
            console.log(`Usuário ${email} cadastrado como Administrador.`);
        }
    } finally {
        trava.releaseLock();
    }
}

/**
 * Cadastra um usuário pelo editor (equivale ao antigo "python -m app.cli criar-usuario"): ajuste os valores
 * abaixo e execute. Perfis: [ADMINISTRADOR], [AUDITORIA] ou os dois ([ADMINISTRADOR, AUDITORIA]).
 */
function cadastrarUsuario() {
    const nome = "Fulano de Tal";
    const email = "fulano@prefeitura.rio";
    const perfis = [ADMINISTRADOR];

    const trava = LockService.getScriptLock();
    trava.waitLock(30000);
    try {
        const id = RepoUsuarios.inserir(nome, normalizarEmail(email), perfis, agora());
        Banco.gravar();
        console.log(id === null ? `Já existe um usuário com o e-mail ${email}.` : `Usuário ${email} cadastrado com o perfil ${perfis.map((id) => PERFIS[id]).join(", ")}.`);
    } finally {
        trava.releaseLock();
    }
}
