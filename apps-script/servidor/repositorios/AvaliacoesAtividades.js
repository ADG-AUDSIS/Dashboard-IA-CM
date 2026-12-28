/** Aba `avaliacoes_ae` (avaliação das atividades essenciais em cada ano de referência) e os vínculos de cada
 * resposta com instrumentos referenciais e papéis de trabalho. */

// Aba de vínculo da resposta e a coluna do item vinculado; aba de onde vêm os itens. Nomes fixos, nunca do usuário.
const VINCULOS = {
    instrumentos: { tabela: "avaliacao_ae_instrumentos", coluna: "id_instrumento", cadastro: "instrumentos_referenciais" },
    papeis: { tabela: "avaliacao_ae_papeis", coluna: "id_papel_trabalho", cadastro: "papeis_trabalho" },
};

const RepoAvaliadas = {
    /** KPAs ativas do ano, de nível e elemento ativos, que têm ao menos uma atividade ativa (são as que têm o que
     * avaliar). Na ordem de apresentação: nível, elemento e número da KPA. */
    _kpasDaAvaliacao(anoId) {
        const niveis = porId(Banco.onde("ano_nivel", (n) => n.id_ano_referencia === anoId && n.ativo === 1));
        const elementos = porId(Banco.onde("ano_elemento", (e) => e.ativo === 1));
        const comAtividade = new Set(Banco.onde("atividades_essenciais", (a) => a.ativo === 1).map((a) => a.id_kpa));
        const kpas = Banco.onde(
            "kpas",
            (k) => k.ativo === 1 && niveis.has(k.id_ano_nivel) && elementos.has(k.id_ano_elemento) && comAtividade.has(k.id),
        ).map((k) => {
            const nivel = niveis.get(k.id_ano_nivel);
            const elemento = elementos.get(k.id_ano_elemento);
            return {
                id: k.id, numero: k.numero, nome: k.nome,
                id_nivel: nivel.id, nivel: nivel.nome, nivel_ordem: nivel.ordem,
                id_elemento: elemento.id, elemento: elemento.nome, elemento_ordem: elemento.ordem,
            };
        });
        return ordenarPor(kpas, (k) => [k.nivel_ordem, k.nivel, k.elemento_ordem, k.elemento, chaveNumero(k.numero)]);
    },

    /** Respostas do ano, por atividade. */
    _respostas(anoId) {
        return new Map(Banco.onde("avaliacoes_ae", (r) => r.id_ano_referencia === anoId).map((r) => [r.id_atividades, r]));
    },

    /** Ids vinculados às respostas do ano, por atividade (em ordem crescente). */
    _vinculos(anoId, tipo) {
        const { tabela, coluna } = VINCULOS[tipo];
        const atividadeDaResposta = new Map(
            Banco.onde("avaliacoes_ae", (r) => r.id_ano_referencia === anoId).map((r) => [r.id, r.id_atividades]),
        );
        const porAtividade = new Map();
        for (const v of ordenarPor(Banco.todos(tabela), (v) => v[coluna])) {
            const atividade = atividadeDaResposta.get(v.id_avaliacao_ae);
            if (atividade === undefined) continue;
            if (!porAtividade.has(atividade)) porAtividade.set(atividade, []);
            porAtividade.get(atividade).push(v[coluna]);
        }
        return porAtividade;
    },

    /** Atividades ativas das KPAs, por KPA, com o que já foi gravado no ano (null = não avaliado). */
    _atividades(anoId, kpasIds) {
        const kpas = new Set(kpasIds);
        const respostas = RepoAvaliadas._respostas(anoId);
        const instrumentos = RepoAvaliadas._vinculos(anoId, "instrumentos");
        const papeis = RepoAvaliadas._vinculos(anoId, "papeis");
        const booleano = (valor) => (valor === null || valor === undefined ? null : Boolean(valor));
        const porKpa = new Map();
        for (const a of ordenarPor(Banco.onde("atividades_essenciais", (a) => kpas.has(a.id_kpa) && a.ativo === 1), (a) => a.id)) {
            const resposta = respostas.get(a.id);
            if (!porKpa.has(a.id_kpa)) porKpa.set(a.id_kpa, []);
            porKpa.get(a.id_kpa).push({
                id: a.id,
                nome: a.nome,
                existencia: booleano(resposta?.existencia),
                institucionalizacao: booleano(resposta?.institucionalizacao),
                instrumentos: instrumentos.get(a.id) ?? [],
                papeis: papeis.get(a.id) ?? [],
            });
        }
        return porKpa;
    },

    /**
     * Níveis da avaliação que têm KPAs para avaliar (um nível sem KPAs não aparece), em ordem.
     *
     * Um nível está concluído quando todas as suas atividades têm Sim ou Não em existência e em
     * institucionalização. Um nível só pode ser avaliado com todos os anteriores concluídos: `pendente`
     * traz o primeiro nível anterior não concluído (nome e quantas atividades faltam) ou null se liberado.
     *
     * Depois que um nível posterior tem alguma resposta (Sim ou Não), o nível deixa de aceitar "Não avaliado":
     * `nivel_posterior_avaliado` traz o nome desse nível posterior ou null.
     */
    niveisDaAvaliacao(anoId) {
        const kpas = RepoAvaliadas._kpasDaAvaliacao(anoId);
        const atividades = kpas.length ? RepoAvaliadas._atividades(anoId, kpas.map((k) => k.id)) : new Map();
        const niveis = new Map();
        for (const k of kpas) {
            if (!niveis.has(k.id_nivel)) {
                niveis.set(k.id_nivel, { id: k.id_nivel, nome: k.nivel, total: 0, avaliadas: 0, iniciado: false });
            }
            const nivel = niveis.get(k.id_nivel);
            for (const a of atividades.get(k.id) ?? []) {
                nivel.total += 1;
                if (a.existencia !== null && a.institucionalizacao !== null) nivel.avaliadas += 1;
                if (a.existencia !== null || a.institucionalizacao !== null) nivel.iniciado = true;
            }
        }
        const lista = [...niveis.values()];
        let pendente = null;
        for (const nivel of lista) {
            nivel.concluido = nivel.avaliadas === nivel.total;
            nivel.pendente = pendente;
            if (pendente === null && !nivel.concluido) pendente = { nome: nivel.nome, faltam: nivel.total - nivel.avaliadas };
        }
        // De trás para frente: o primeiro nível posterior que já tem resposta trava o "Não avaliado" dos anteriores
        let posterior = null;
        for (const nivel of [...lista].reverse()) {
            nivel.nivel_posterior_avaliado = posterior;
            if (nivel.iniciado) posterior = nivel.nome;
        }
        return lista.map(({ iniciado, ...nivel }) => nivel);
    },

    /** Quantas atividades do ano estão associadas a cada item (instrumento ou papel), do mais associado para o
     * menos e, no empate, por nome. Entram os itens ativos e os inativos que ainda têm associações. */
    contagemVinculos(anoId, tipo) {
        const { tabela, coluna, cadastro } = VINCULOS[tipo];
        const respostasDoAno = new Set(Banco.onde("avaliacoes_ae", (r) => r.id_ano_referencia === anoId).map((r) => r.id));
        const quantidades = new Map();
        for (const v of Banco.todos(tabela)) {
            if (respostasDoAno.has(v.id_avaliacao_ae)) quantidades.set(v[coluna], (quantidades.get(v[coluna]) ?? 0) + 1);
        }
        const itens = Banco.todos(cadastro)
            .map((c) => ({ id: c.id, nome: c.nome, quantidade: quantidades.get(c.id) ?? 0, ativo: c.ativo }))
            .filter((c) => c.ativo === 1 || c.quantidade > 0);
        return ordenarPor(itens, (c) => [-c.quantidade, c.nome]).map(({ ativo, ...item }) => item);
    },

    _idsVinculados(respostaId, tipo) {
        const { tabela, coluna } = VINCULOS[tipo];
        return new Set(Banco.onde(tabela, (v) => v.id_avaliacao_ae === respostaId).map((v) => v[coluna]));
    },

    _substituirVinculos(respostaId, tipo, ids) {
        const { tabela, coluna } = VINCULOS[tipo];
        Banco.excluir(tabela, (v) => v.id_avaliacao_ae === respostaId);
        for (const id of ids) Banco.inserir(tabela, { id_avaliacao_ae: respostaId, [coluna]: id });
    },

    /** Todas as KPAs do ano, em ordem, cada uma com as atividades e o que foi gravado. */
    kpasComAtividades(anoId) {
        const kpas = RepoAvaliadas._kpasDaAvaliacao(anoId);
        const atividades = kpas.length ? RepoAvaliadas._atividades(anoId, kpas.map((k) => k.id)) : new Map();
        return kpas.map((k) => ({
            id: k.id, numero: k.numero, nome: k.nome, id_nivel: k.id_nivel, id_elemento: k.id_elemento,
            atividades: atividades.get(k.id) ?? [],
        }));
    },

    /** O nível com as KPAs agrupadas por elemento e as atividades de cada KPA.
     * null se o nível não tiver KPAs para avaliar neste ano. */
    nivelDaAvaliacao(anoId, nivelId) {
        const kpas = RepoAvaliadas._kpasDaAvaliacao(anoId).filter((k) => k.id_nivel === nivelId);
        if (!kpas.length) return null;
        const atividades = RepoAvaliadas._atividades(anoId, kpas.map((k) => k.id));
        const elementos = new Map();
        for (const k of kpas) {
            if (!elementos.has(k.id_elemento)) elementos.set(k.id_elemento, { id: k.id_elemento, nome: k.elemento, kpas: [] });
            elementos.get(k.id_elemento).kpas.push({ id: k.id, numero: k.numero, nome: k.nome, atividades: atividades.get(k.id) ?? [] });
        }
        return { id: nivelId, nome: kpas[0].nivel, elementos: [...elementos.values()] };
    },

    /**
     * Cria o registro da atividade no ano ou, se a marcação ou os vínculos (instrumentos referenciais e papéis
     * de trabalho) mudaram, atualiza (assim a data e o usuário refletem a última alteração real). null = não
     * avaliado. Atividade ainda sem registro, com os dois campos "não avaliado" e sem vínculos, não gera registro.
     * Devolve true se gravou.
     */
    salvar(anoId, atividadeId, existencia, institucionalizacao, instrumentos, papeis, momento, usuarioId) {
        const [novaExistencia, novaInstitucionalizacao] = [existencia, institucionalizacao].map((v) => (v === null ? null : Number(v)));
        const novosVinculos = { instrumentos, papeis };
        const atual = Banco.todos("avaliacoes_ae").find((r) => r.id_ano_referencia === anoId && r.id_atividades === atividadeId);
        if (!atual) {
            if (novaExistencia === null && novaInstitucionalizacao === null && !instrumentos.size && !papeis.size) return false;
            const respostaId = Banco.inserir("avaliacoes_ae", {
                id_atividades: atividadeId, id_ano_referencia: anoId, existencia: novaExistencia,
                institucionalizacao: novaInstitucionalizacao, data_atualizacao: momento, usuario_id: usuarioId,
            });
            for (const [tipo, ids] of Object.entries(novosVinculos)) RepoAvaliadas._substituirVinculos(respostaId, tipo, ids);
            return true;
        }
        const mesmoConjunto = (a, b) => a.size === b.size && [...a].every((id) => b.has(id));
        const mudaram = {};
        for (const [tipo, ids] of Object.entries(novosVinculos)) mudaram[tipo] = !mesmoConjunto(RepoAvaliadas._idsVinculados(atual.id, tipo), ids);
        const marcacaoIgual = atual.existencia === novaExistencia && atual.institucionalizacao === novaInstitucionalizacao;
        if (marcacaoIgual && !mudaram.instrumentos && !mudaram.papeis) return false;
        Banco.atualizar("avaliacoes_ae", atual.id, {
            existencia: novaExistencia, institucionalizacao: novaInstitucionalizacao, data_atualizacao: momento, usuario_id: usuarioId,
        });
        for (const [tipo, mudou] of Object.entries(mudaram)) {
            if (mudou) RepoAvaliadas._substituirVinculos(atual.id, tipo, novosVinculos[tipo]);
        }
        return true;
    },
};
