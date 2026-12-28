/** Aba `ano_referencia` e a estrutura de cada ano (níveis, elementos, KPAs e atividades essenciais). */
const RepoAnos = {
    _paraObjeto(linha) {
        return { id: linha.id, ano: linha.ano, ativo: Boolean(linha.ativo) };
    },

    /** Do mais recente para o mais antigo; com `ateAno`, só os anos até ele. */
    listar({ ateAno = null, somenteAtivos = false } = {}) {
        const anos = Banco.onde(
            "ano_referencia",
            (a) => (ateAno === null || a.ano <= ateAno) && (!somenteAtivos || a.ativo === 1),
        );
        return ordenarPor(anos, (a) => -a.ano).map(RepoAnos._paraObjeto);
    },

    buscarPorId(anoId) {
        const linha = Banco.buscar("ano_referencia", anoId);
        return linha ? RepoAnos._paraObjeto(linha) : null;
    },

    buscarPorAno(ano) {
        const linha = Banco.todos("ano_referencia").find((a) => a.ano === ano);
        return linha ? RepoAnos._paraObjeto(linha) : null;
    },

    /** O ano de referência mais recente anterior a `ano` (null se não houver). */
    ultimoAntesDe(ano) {
        return RepoAnos.listar().find((a) => a.ano < ano) ?? null;
    },

    /** Com a data da última alteração das respostas do ano (null se ainda não há respostas). */
    buscarComData(anoId) {
        const ano = RepoAnos.buscarPorId(anoId);
        if (!ano) return null;
        const datas = Banco.onde("avaliacoes_ae", (r) => r.id_ano_referencia === anoId).map((r) => r.data_atualizacao);
        return { ...ano, data_atualizacao: datas.length ? Math.max(...datas) : null };
    },

    inserir(ano) {
        return Banco.inserir("ano_referencia", { ano, ativo: 1 });
    },

    alterarAtivo(anoId, ativo) {
        Banco.atualizar("ano_referencia", anoId, { ativo: Number(ativo) });
    },

    /** Copia para o ano de destino os níveis, elementos, KPAs e atividades essenciais do ano de origem, inclusive
     * os inativos. Não copia as metas dos níveis (o administrador as preenche depois) nem as respostas. */
    copiarEstrutura(origemId, destinoId) {
        const niveis = new Map();
        for (const n of ordenarPor(Banco.onde("ano_nivel", (n) => n.id_ano_referencia === origemId), (n) => n.id)) {
            niveis.set(n.id, Banco.inserir("ano_nivel", {
                id_ano_referencia: destinoId, nome: n.nome, ordem: n.ordem, ativo: n.ativo,
            }));
        }
        const elementos = new Map();
        for (const e of ordenarPor(Banco.onde("ano_elemento", (e) => e.id_ano_referencia === origemId), (e) => e.id)) {
            elementos.set(e.id, Banco.inserir("ano_elemento", {
                id_ano_referencia: destinoId, nome: e.nome, ordem: e.ordem, ativo: e.ativo,
            }));
        }
        const kpas = new Map();
        for (const k of ordenarPor(Banco.onde("kpas", (k) => niveis.has(k.id_ano_nivel)), (k) => k.id)) {
            kpas.set(k.id, Banco.inserir("kpas", {
                numero: k.numero, id_ano_nivel: niveis.get(k.id_ano_nivel), id_ano_elemento: elementos.get(k.id_ano_elemento),
                nome: k.nome, ativo: k.ativo,
            }));
        }
        for (const a of ordenarPor(Banco.onde("atividades_essenciais", (a) => kpas.has(a.id_kpa)), (a) => a.id)) {
            Banco.inserir("atividades_essenciais", { id_kpa: kpas.get(a.id_kpa), nome: a.nome, ativo: a.ativo });
        }
    },

    /** Exclui o ano e toda a sua estrutura. Recusa (devolve false, sem excluir nada) se o ano tem respostas. */
    excluir(anoId) {
        if (Banco.onde("avaliacoes_ae", (r) => r.id_ano_referencia === anoId).length) return false;
        const niveis = new Set(Banco.onde("ano_nivel", (n) => n.id_ano_referencia === anoId).map((n) => n.id));
        const kpas = new Set(Banco.onde("kpas", (k) => niveis.has(k.id_ano_nivel)).map((k) => k.id));
        Banco.excluir("atividades_essenciais", (a) => kpas.has(a.id_kpa));
        Banco.excluir("kpas", (k) => kpas.has(k.id));
        Banco.excluir("ano_nivel", (n) => n.id_ano_referencia === anoId);
        Banco.excluir("ano_elemento", (e) => e.id_ano_referencia === anoId);
        Banco.excluir("ano_referencia", (a) => a.id === anoId);
        return true;
    },

    /** Níveis ativos do ano, na ordem de apresentação. */
    niveis(anoId) {
        const niveis = Banco.onde("ano_nivel", (n) => n.id_ano_referencia === anoId && n.ativo === 1);
        return ordenarPor(niveis, (n) => [n.ordem, n.nome]).map((n) => ({ id: n.id, nome: n.nome }));
    },

    /** Elementos ativos do ano, na ordem de apresentação. */
    elementos(anoId) {
        const elementos = Banco.onde("ano_elemento", (e) => e.id_ano_referencia === anoId && e.ativo === 1);
        return ordenarPor(elementos, (e) => [e.ordem, e.nome]).map((e) => ({ id: e.id, nome: e.nome }));
    },
};
