/**
 * Rotas da área administrativa: /api/auth/sessao e /api/admin/*. Todas exigem usuário cadastrado (contextoAdmin);
 * `permissao` limita a rota aos perfis que a têm (Permissoes.js).
 */

// ---------------------------------------------------------------- anos de referência e a estrutura de cada um

/** Recusa (404) ano inexistente nas rotas /anos/{ano_id}/... */
function conferirAno(anoId) {
    const ano = RepoAnos.buscarPorId(anoId);
    if (!ano) throw new ErroHttp(404, "Ano de referência não encontrado.");
    return ano;
}

function ouNaoEncontrado(registro, mensagem) {
    if (!registro) throw new ErroHttp(404, mensagem);
    return registro;
}

function lerNivel(corpo) {
    Validar.corpo(corpo);
    return {
        nome: Validar.texto(corpo, "nome", "Nome", 200),
        // Ordem de apresentação (menor primeiro). Se omitida no cadastro, o nível vai para o fim da lista.
        ordem: Validar.inteiro(corpo, "ordem", "Ordem", { minimo: 0, maximo: 9999, opcional: true }),
        ativo: Validar.booleano(corpo, "ativo", "Ativo", true),
        // Metas do nível no ano, em percentual; null = sem meta
        meta_existencia: Validar.numeroOpcional(corpo, "meta_existencia", "Meta existência", 0, 100),
        meta_institucionalizacao: Validar.numeroOpcional(corpo, "meta_institucionalizacao", "Meta institucionalização", 0, 100),
    };
}

function lerElemento(corpo) {
    Validar.corpo(corpo);
    return {
        nome: Validar.texto(corpo, "nome", "Nome", 200),
        ordem: Validar.inteiro(corpo, "ordem", "Ordem", { minimo: 0, maximo: 9999, opcional: true }),
        ativo: Validar.booleano(corpo, "ativo", "Ativo", true),
    };
}

/** KPA: nível e elemento precisam ser do mesmo ano. */
function lerKpa(anoId, corpo) {
    Validar.corpo(corpo);
    const dados = {
        numero: Validar.texto(corpo, "numero", "Número", 20),
        id_nivel: Validar.inteiro(corpo, "id_nivel", "Nível", { minimo: 1 }),
        id_elemento: Validar.inteiro(corpo, "id_elemento", "Elemento", { minimo: 1 }),
        nome: Validar.texto(corpo, "nome", "Nome", 200),
        ativo: Validar.booleano(corpo, "ativo", "Ativo", true),
    };
    if (!RepoNiveis.buscarPorId(anoId, dados.id_nivel)) throw new ErroHttp(400, "Nível não encontrado neste ano.");
    if (!RepoElementos.buscarPorId(anoId, dados.id_elemento)) throw new ErroHttp(400, "Elemento não encontrado neste ano.");
    return dados;
}

function lerAtividade(anoId, corpo) {
    Validar.corpo(corpo);
    const dados = {
        id_kpa: Validar.inteiro(corpo, "id_kpa", "KPA", { minimo: 1 }),
        nome: Validar.texto(corpo, "nome", "Atividade", 1000),
        ativo: Validar.booleano(corpo, "ativo", "Ativo", true),
    };
    if (!RepoKpas.buscarPorId(anoId, dados.id_kpa)) throw new ErroHttp(400, "KPA não encontrada neste ano.");
    return dados;
}

function rotasAnos() {
    const p = GERENCIAR_ANOS;
    const nivelOu404 = (anoId, id) => ouNaoEncontrado(RepoNiveis.buscarPorId(anoId, id), "Nível não encontrado.");
    const elementoOu404 = (anoId, id) => ouNaoEncontrado(RepoElementos.buscarPorId(anoId, id), "Elemento não encontrado.");
    const kpaOu404 = (anoId, id) => ouNaoEncontrado(RepoKpas.buscarPorId(anoId, id), "KPA não encontrada.");
    const atividadeOu404 = (anoId, id) => ouNaoEncontrado(RepoAtividades.buscarPorId(anoId, id), "Atividade essencial não encontrada.");
    return [
        { metodo: "GET", caminho: "/api/admin/anos", permissao: p, executar: () => RepoAnos.listar() },
        {
            metodo: "POST", caminho: "/api/admin/anos", permissao: p,
            executar: ({ corpo }) => {
                Validar.corpo(corpo);
                const ano = Validar.inteiro(corpo, "ano", "Ano", { minimo: 2000, maximo: 2100 });
                // Ano de referência cuja estrutura (níveis, elementos, KPAs e atividades) é copiada; null = ano vazio
                const copiarDe = Validar.inteiro(corpo, "copiar_de", "Copiar a estrutura de", { minimo: 1, opcional: true });
                if (RepoAnos.buscarPorAno(ano)) throw new ErroHttp(409, `O ano ${ano} já está cadastrado.`);
                if (copiarDe !== null && !RepoAnos.buscarPorId(copiarDe)) throw new ErroHttp(400, "Ano de origem da cópia não encontrado.");
                const anoId = RepoAnos.inserir(ano);
                if (copiarDe !== null) RepoAnos.copiarEstrutura(copiarDe, anoId);
                return RepoAnos.buscarPorId(anoId);
            },
        },
        {
            // Ativa ou desativa o ano; inativo, ele não aparece na área pública
            metodo: "PUT", caminho: "/api/admin/anos/{ano_id}/ativo", permissao: p,
            executar: ({ params, corpo }) => {
                const ano = conferirAno(params.ano_id);
                const ativo = Validar.booleano(Validar.corpo(corpo), "ativo", "Ativo", undefined);
                if (ativo === undefined) throw new ErroHttp(422, "Ativo: preenchimento obrigatório.");
                RepoAnos.alterarAtivo(ano.id, ativo);
                return RepoAnos.buscarPorId(ano.id);
            },
        },
        {
            metodo: "DELETE", caminho: "/api/admin/anos/{ano_id}", permissao: p,
            executar: ({ params }) => {
                const ano = conferirAno(params.ano_id);
                if (!RepoAnos.excluir(ano.id)) {
                    throw new ErroHttp(409, `O ano ${ano.ano} já tem atividades avaliadas e não pode ser excluído.`);
                }
            },
        },

        // Níveis
        {
            metodo: "GET", caminho: "/api/admin/anos/{ano_id}/niveis", permissao: p,
            executar: ({ params }) => RepoNiveis.listar(conferirAno(params.ano_id).id),
        },
        {
            metodo: "POST", caminho: "/api/admin/anos/{ano_id}/niveis", permissao: p,
            executar: ({ params, corpo }) => {
                const anoId = conferirAno(params.ano_id).id;
                const dados = lerNivel(corpo);
                if (dados.ordem === null) dados.ordem = RepoNiveis.proximaOrdem(anoId);
                return RepoNiveis.buscarPorId(anoId, RepoNiveis.inserir(anoId, dados));
            },
        },
        {
            metodo: "PUT", caminho: "/api/admin/anos/{ano_id}/niveis/{nivel_id}", permissao: p,
            executar: ({ params, corpo }) => {
                const anoId = conferirAno(params.ano_id).id;
                const atual = nivelOu404(anoId, params.nivel_id);
                const dados = lerNivel(corpo);
                if (dados.ordem === null) dados.ordem = atual.ordem;
                RepoNiveis.atualizar(atual.id, dados);
                return RepoNiveis.buscarPorId(anoId, atual.id);
            },
        },
        {
            metodo: "DELETE", caminho: "/api/admin/anos/{ano_id}/niveis/{nivel_id}", permissao: p,
            executar: ({ params }) => {
                const nivel = nivelOu404(conferirAno(params.ano_id).id, params.nivel_id);
                if (!RepoNiveis.excluir(nivel.id)) {
                    throw new ErroHttp(409, "Este nível tem KPAs vinculadas. Exclua-as ou desative o nível.");
                }
            },
        },

        // Elementos
        {
            metodo: "GET", caminho: "/api/admin/anos/{ano_id}/elementos", permissao: p,
            executar: ({ params }) => RepoElementos.listar(conferirAno(params.ano_id).id),
        },
        {
            metodo: "POST", caminho: "/api/admin/anos/{ano_id}/elementos", permissao: p,
            executar: ({ params, corpo }) => {
                const anoId = conferirAno(params.ano_id).id;
                const dados = lerElemento(corpo);
                if (dados.ordem === null) dados.ordem = RepoElementos.proximaOrdem(anoId);
                return RepoElementos.buscarPorId(anoId, RepoElementos.inserir(anoId, dados));
            },
        },
        {
            metodo: "PUT", caminho: "/api/admin/anos/{ano_id}/elementos/{elemento_id}", permissao: p,
            executar: ({ params, corpo }) => {
                const anoId = conferirAno(params.ano_id).id;
                const atual = elementoOu404(anoId, params.elemento_id);
                const dados = lerElemento(corpo);
                if (dados.ordem === null) dados.ordem = atual.ordem;
                RepoElementos.atualizar(atual.id, dados);
                return RepoElementos.buscarPorId(anoId, atual.id);
            },
        },
        {
            metodo: "DELETE", caminho: "/api/admin/anos/{ano_id}/elementos/{elemento_id}", permissao: p,
            executar: ({ params }) => {
                const elemento = elementoOu404(conferirAno(params.ano_id).id, params.elemento_id);
                if (!RepoElementos.excluir(elemento.id)) {
                    throw new ErroHttp(409, "Este elemento tem KPAs vinculadas. Exclua-as ou desative o elemento.");
                }
            },
        },

        // KPAs
        {
            metodo: "GET", caminho: "/api/admin/anos/{ano_id}/kpas", permissao: p,
            executar: ({ params }) => RepoKpas.listar(conferirAno(params.ano_id).id),
        },
        {
            // Níveis e elementos do ano para os campos de seleção
            metodo: "GET", caminho: "/api/admin/anos/{ano_id}/kpas/opcoes", permissao: p,
            executar: ({ params }) => {
                const anoId = conferirAno(params.ano_id).id;
                return { niveis: RepoNiveis.listar(anoId), elementos: RepoElementos.listar(anoId) };
            },
        },
        {
            metodo: "POST", caminho: "/api/admin/anos/{ano_id}/kpas", permissao: p,
            executar: ({ params, corpo }) => {
                const anoId = conferirAno(params.ano_id).id;
                return RepoKpas.buscarPorId(anoId, RepoKpas.inserir(lerKpa(anoId, corpo)));
            },
        },
        {
            metodo: "PUT", caminho: "/api/admin/anos/{ano_id}/kpas/{kpa_id}", permissao: p,
            executar: ({ params, corpo }) => {
                const anoId = conferirAno(params.ano_id).id;
                const kpa = kpaOu404(anoId, params.kpa_id);
                RepoKpas.atualizar(kpa.id, lerKpa(anoId, corpo));
                return RepoKpas.buscarPorId(anoId, kpa.id);
            },
        },
        {
            metodo: "DELETE", caminho: "/api/admin/anos/{ano_id}/kpas/{kpa_id}", permissao: p,
            executar: ({ params }) => {
                const kpa = kpaOu404(conferirAno(params.ano_id).id, params.kpa_id);
                if (!RepoKpas.excluir(kpa.id)) {
                    throw new ErroHttp(409, "Esta KPA tem atividades essenciais vinculadas. Exclua-as ou desative a KPA.");
                }
            },
        },

        // Atividades essenciais
        {
            metodo: "GET", caminho: "/api/admin/anos/{ano_id}/atividades", permissao: p,
            executar: ({ params }) => RepoAtividades.listar(conferirAno(params.ano_id).id),
        },
        {
            // KPAs do ano para o campo de seleção e o filtro
            metodo: "GET", caminho: "/api/admin/anos/{ano_id}/atividades/opcoes", permissao: p,
            executar: ({ params }) => ({ kpas: RepoKpas.listar(conferirAno(params.ano_id).id) }),
        },
        {
            metodo: "POST", caminho: "/api/admin/anos/{ano_id}/atividades", permissao: p,
            executar: ({ params, corpo }) => {
                const anoId = conferirAno(params.ano_id).id;
                return RepoAtividades.buscarPorId(anoId, RepoAtividades.inserir(lerAtividade(anoId, corpo)));
            },
        },
        {
            metodo: "PUT", caminho: "/api/admin/anos/{ano_id}/atividades/{atividade_id}", permissao: p,
            executar: ({ params, corpo }) => {
                const anoId = conferirAno(params.ano_id).id;
                const atividade = atividadeOu404(anoId, params.atividade_id);
                RepoAtividades.atualizar(atividade.id, lerAtividade(anoId, corpo));
                return RepoAtividades.buscarPorId(anoId, atividade.id);
            },
        },
        {
            metodo: "DELETE", caminho: "/api/admin/anos/{ano_id}/atividades/{atividade_id}", permissao: p,
            executar: ({ params }) => {
                const atividade = atividadeOu404(conferirAno(params.ano_id).id, params.atividade_id);
                if (!RepoAtividades.excluir(atividade.id)) {
                    throw new ErroHttp(409, "Esta atividade já tem respostas em avaliações. Desative-a em vez de excluir.");
                }
            },
        },
    ];
}

// ---------------------------------------------------------------- cadastros com nome e ativo

/** Rotas de um cadastro com nome e ativo (instrumentos referenciais, papéis de trabalho). */
function rotasNomeAtivo({ caminho, permissao, repo, rotulo, naoEncontrado, emUso }) {
    const lerDados = (corpo) => {
        Validar.corpo(corpo);
        return { nome: Validar.texto(corpo, "nome", "Nome", 200), ativo: Validar.booleano(corpo, "ativo", "Ativo", true) };
    };
    const ou404 = (id) => ouNaoEncontrado(repo.buscarPorId(id), naoEncontrado);
    return [
        { metodo: "GET", caminho, permissao, executar: () => repo.listar() },
        {
            metodo: "POST", caminho, permissao,
            executar: ({ corpo }) => {
                const { nome, ativo } = lerDados(corpo);
                return repo.buscarPorId(repo.inserir(nome, ativo));
            },
        },
        {
            metodo: "PUT", caminho: `${caminho}/{id}`, permissao,
            executar: ({ params, corpo }) => {
                const registro = ou404(params.id);
                const { nome, ativo } = lerDados(corpo);
                repo.atualizar(registro.id, nome, ativo);
                return repo.buscarPorId(registro.id);
            },
        },
        {
            metodo: "DELETE", caminho: `${caminho}/{id}`, permissao,
            executar: ({ params }) => {
                if (!repo.excluir(ou404(params.id).id)) throw new ErroHttp(409, `Este ${rotulo} ${emUso}`);
            },
        },
    ];
}

// ---------------------------------------------------------------- avaliação (perfil Auditoria)

/**
 * Avaliação das atividades essenciais: ano -> nível -> atividades das KPAs do nível.
 *
 * Podem ser avaliados o ano atual e todos os anteriores (mesmo desativados: o ativo só vale para a área pública);
 * ano futuro não. Se o ano atual ainda não estiver cadastrado, a Auditoria pode criá-lo: a estrutura é copiada
 * do ano mais recente, como na tela Ano de referência (sem as metas).
 */
function avaliacaoOu404(anoId) {
    const ano = RepoAnos.buscarPorId(anoId);
    if (!ano || ano.ano > anoAtual()) throw new ErroHttp(404, "Avaliação não encontrada.");
    return ano;
}

function mensagemPendente(nivel) {
    const { nome, faltam } = nivel.pendente;
    const atividades = faltam === 1 ? "atividade" : "atividades";
    return `Para avaliar o ${nivel.nome}, é preciso concluir antes a avaliação do ${nome} ` +
        `(faltam ${faltam} ${atividades} com "Não avaliado").`;
}

/** O nível com as atividades; recusa (409) se algum nível anterior ainda não foi todo avaliado. */
function nivelAvaliacaoOu404(anoId, nivelId) {
    avaliacaoOu404(anoId);
    const situacao = RepoAvaliadas.niveisDaAvaliacao(anoId).find((n) => n.id === nivelId);
    if (!situacao) throw new ErroHttp(404, "Este nível não tem KPAs para avaliar nesta avaliação.");
    if (situacao.pendente) throw new ErroHttp(409, mensagemPendente(situacao));
    return {
        ...RepoAvaliadas.nivelDaAvaliacao(anoId, nivelId),
        concluido: situacao.concluido,
        nivel_posterior_avaliado: situacao.nivel_posterior_avaliado,
    };
}

function rotasAvaliar() {
    const p = AVALIAR_ATIVIDADES;
    return [
        {
            // Anos que podem ser avaliados (atual e anteriores, ativos ou não) e se o ano atual ainda precisa ser criado
            metodo: "GET", caminho: "/api/admin/avaliar", permissao: p,
            executar: () => {
                const atual = anoAtual();
                return { anos: RepoAnos.listar({ ateAno: atual }), ano_atual: atual, criar_ano_atual: !RepoAnos.buscarPorAno(atual) };
            },
        },
        {
            // Cria o ano atual copiando a estrutura do ano mais recente (sem as metas)
            metodo: "POST", caminho: "/api/admin/avaliar/ano-atual", permissao: p,
            executar: () => {
                const atual = anoAtual();
                if (RepoAnos.buscarPorAno(atual)) throw new ErroHttp(409, `O ano ${atual} já está cadastrado.`);
                const origem = RepoAnos.ultimoAntesDe(atual);
                const anoId = RepoAnos.inserir(atual);
                if (origem) RepoAnos.copiarEstrutura(origem.id, anoId);
                return RepoAnos.buscarPorId(anoId);
            },
        },
        {
            // Instrumentos referenciais e papéis de trabalho que podem ser associados às atividades
            // (com os inativos, para exibir vínculos antigos; sem exigir acesso às telas desses cadastros)
            metodo: "GET", caminho: "/api/admin/avaliar/opcoes", permissao: p,
            executar: () => ({ instrumentos: RepoInstrumentos.listar(), papeis: RepoPapeis.listar() }),
        },
        {
            metodo: "GET", caminho: "/api/admin/avaliar/{ano_id}/niveis", permissao: p,
            executar: ({ params }) => RepoAvaliadas.niveisDaAvaliacao(avaliacaoOu404(params.ano_id).id),
        },
        {
            // KPAs do nível agrupadas por elemento, com as atividades de cada KPA
            metodo: "GET", caminho: "/api/admin/avaliar/{ano_id}/niveis/{nivel_id}", permissao: p,
            executar: ({ params }) => nivelAvaliacaoOu404(params.ano_id, params.nivel_id),
        },
        {
            metodo: "PUT", caminho: "/api/admin/avaliar/{ano_id}/niveis/{nivel_id}", permissao: p,
            executar: ({ params, corpo, usuario }) => {
                const { ano_id: anoId, nivel_id: nivelId } = params;
                const nivel = nivelAvaliacaoOu404(anoId, nivelId);
                // Conjunto das atividades das KPAs do nível, gravado de uma vez
                const recebidas = Validar.corpo(corpo).atividades;
                if (!Array.isArray(recebidas) || !recebidas.length) throw new ErroHttp(422, "Nenhuma atividade informada.");
                const atividades = recebidas.map((a) => {
                    if (!a || typeof a !== "object") throw new ErroHttp(422, "Atividade em formato inválido.");
                    return {
                        id_atividade: Validar.inteiro(a, "id_atividade", "Atividade", { minimo: 1 }),
                        // Sim = true, Não = false, Não avaliado = null
                        existencia: Validar.booleanoOuNulo(a, "existencia", "Existência"),
                        institucionalizacao: Validar.booleanoOuNulo(a, "institucionalizacao", "Institucionalização"),
                        instrumentos: Validar.listaDeIds(a, "instrumentos", "Instrumentos referenciais"),
                        papeis: Validar.listaDeIds(a, "papeis", "Papéis de trabalho"),
                    };
                });
                const doNivel = new Set(nivel.elementos.flatMap((e) => e.kpas.flatMap((k) => k.atividades.map((a) => a.id))));
                if (!atividades.every((a) => doNivel.has(a.id_atividade))) {
                    throw new ErroHttp(400, "Há atividades que não pertencem a este nível.");
                }
                const posterior = nivel.nivel_posterior_avaliado;
                if (posterior && atividades.some((a) => a.existencia === null || a.institucionalizacao === null)) {
                    throw new ErroHttp(400, `O ${posterior} já tem avaliações: no ${nivel.nome} todas as atividades precisam ficar com Sim ou Não.`);
                }
                const idsInstrumentos = new Set(RepoInstrumentos.listar().map((i) => i.id));
                const idsPapeis = new Set(RepoPapeis.listar().map((i) => i.id));
                const existem = (ids, validos) => [...ids].every((id) => validos.has(id));
                if (atividades.some((a) => !existem(a.instrumentos, idsInstrumentos) || !existem(a.papeis, idsPapeis))) {
                    throw new ErroHttp(400, "Há instrumentos referenciais ou papéis de trabalho inexistentes.");
                }
                const momento = agora();
                let gravadas = 0;
                for (const a of atividades) {
                    if (RepoAvaliadas.salvar(anoId, a.id_atividade, a.existencia, a.institucionalizacao, a.instrumentos, a.papeis, momento, usuario.id)) {
                        gravadas += 1;
                    }
                }
                return { ...nivelAvaliacaoOu404(anoId, nivelId), gravadas };
            },
        },
    ];
}

// ---------------------------------------------------------------- usuários

/** Perfis marcados no cadastro: pelo menos um, todos existentes (1 = Administrador, 2 = Auditoria). */
function validarPerfis(corpo) {
    const perfis = [...Validar.listaDeIds(corpo, "perfis", "Perfil")];
    if (perfis.length === 0) throw new ErroHttp(422, "Perfil: marque pelo menos um perfil.");
    if (perfis.some((id) => !PERFIS[id])) throw new ErroHttp(422, "Perfil: valor inválido.");
    return perfis;
}

function rotasUsuarios() {
    const p = GERENCIAR_USUARIOS;
    return [
        { metodo: "GET", caminho: "/api/admin/usuarios", permissao: p, executar: () => RepoUsuarios.listar() },
        {
            metodo: "POST", caminho: "/api/admin/usuarios", permissao: p,
            executar: ({ corpo }) => {
                Validar.corpo(corpo);
                const nome = Validar.texto(corpo, "usuario", "Usuário", 100);
                const email = Validar.email(corpo, "email", "E-mail");
                const id = RepoUsuarios.inserir(nome, email, validarPerfis(corpo), agora());
                if (id === null) throw new ErroHttp(409, "Já existe um usuário com este e-mail.");
                return RepoUsuarios.buscarPorId(id);
            },
        },
        {
            metodo: "PUT", caminho: "/api/admin/usuarios/{usuario_id}", permissao: p,
            executar: ({ params, corpo, usuario }) => {
                Validar.corpo(corpo);
                const nome = Validar.texto(corpo, "usuario", "Usuário", 100);
                const perfis = validarPerfis(corpo);
                // Sem isso o administrador poderia se trancar fora da tela de usuários
                if (params.usuario_id === usuario.id && !perfis.includes(ADMINISTRADOR)) {
                    throw new ErroHttp(400, "Você não pode tirar o perfil Administrador do próprio usuário.");
                }
                if (!RepoUsuarios.atualizar(params.usuario_id, nome, perfis)) throw new ErroHttp(404, "Usuário não encontrado.");
                return RepoUsuarios.buscarPorId(params.usuario_id);
            },
        },
        {
            metodo: "DELETE", caminho: "/api/admin/usuarios/{usuario_id}", permissao: p,
            executar: ({ params, usuario }) => {
                if (params.usuario_id === usuario.id) throw new ErroHttp(400, "Você não pode excluir o próprio usuário.");
                if (!RepoUsuarios.excluir(params.usuario_id)) throw new ErroHttp(404, "Usuário não encontrado.");
            },
        },
    ];
}

// ---------------------------------------------------------------- todas as rotas

function rotasAdmin() {
    return [
        {
            metodo: "GET", caminho: "/api/auth/sessao",
            executar: ({ usuario }) => ({
                usuario: usuario.usuario,
                email: usuario.email,
                // Com mais de um perfil, o frontend pede para escolher um e mostra só as telas dele.
                // As permissões servem só para esconder o que o perfil não usa; quem bloqueia é o servidor
                perfis: usuario.perfis.map((id) => ({ id, nome: PERFIS[id], permissoes: [...permissoesDoPerfil(id)].sort() })),
            }),
        },
        ...rotasAnos(),
        ...rotasNomeAtivo({
            caminho: "/api/admin/instrumentos", permissao: GERENCIAR_INSTRUMENTOS, repo: RepoInstrumentos,
            rotulo: "instrumento referencial", naoEncontrado: "Instrumento referencial não encontrado.",
            emUso: "está associado a atividades avaliadas. Desative-o em vez de excluir.",
        }),
        ...rotasNomeAtivo({
            caminho: "/api/admin/papeis", permissao: GERENCIAR_PAPEIS, repo: RepoPapeis,
            rotulo: "papel de trabalho", naoEncontrado: "Papel de trabalho não encontrado.",
            emUso: "está associado a atividades avaliadas. Desative-o em vez de excluir.",
        }),
        ...rotasAvaliar(),
        ...rotasUsuarios(),
    ];
}
