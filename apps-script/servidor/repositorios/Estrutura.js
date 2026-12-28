/** Estrutura de cada ano de referência: abas `ano_nivel` (com as metas do nível no ano), `ano_elemento`, `kpas` e
 * `atividades_essenciais`. As exclusões devolvem false quando algo ainda depende do registro (o papel da chave
 * estrangeira no banco SQLite). */

/** Próxima ordem de apresentação (fim da lista). */
function _proximaOrdem(tabela, anoId) {
    return Banco.onde(tabela, (l) => l.id_ano_referencia === anoId).reduce((maior, l) => Math.max(maior, l.ordem), 0) + 1;
}

const RepoNiveis = {
    _paraObjeto(n) {
        return {
            id: n.id, nome: n.nome, ordem: n.ordem, ativo: Boolean(n.ativo),
            meta_existencia: n.meta_existencia, meta_institucionalizacao: n.meta_institucionalizacao,
        };
    },

    /** Ordem de apresentação definida no cadastro; empate desfeito pelo nome. */
    listar(anoId) {
        const niveis = Banco.onde("ano_nivel", (n) => n.id_ano_referencia === anoId);
        return ordenarPor(niveis, (n) => [n.ordem, n.nome]).map(RepoNiveis._paraObjeto);
    },

    buscarPorId(anoId, nivelId) {
        const n = Banco.buscar("ano_nivel", nivelId);
        return n && n.id_ano_referencia === anoId ? RepoNiveis._paraObjeto(n) : null;
    },

    proximaOrdem(anoId) {
        return _proximaOrdem("ano_nivel", anoId);
    },

    inserir(anoId, { nome, ordem, ativo, meta_existencia, meta_institucionalizacao }) {
        return Banco.inserir("ano_nivel", {
            id_ano_referencia: anoId, nome, ordem, ativo: Number(ativo), meta_existencia, meta_institucionalizacao,
        });
    },

    atualizar(nivelId, { nome, ordem, ativo, meta_existencia, meta_institucionalizacao }) {
        Banco.atualizar("ano_nivel", nivelId, { nome, ordem, ativo: Number(ativo), meta_existencia, meta_institucionalizacao });
    },

    excluir(nivelId) {
        if (Banco.onde("kpas", (k) => k.id_ano_nivel === nivelId).length) return false;
        Banco.excluir("ano_nivel", (n) => n.id === nivelId);
        return true;
    },
};

const RepoElementos = {
    _paraObjeto(e) {
        return { id: e.id, nome: e.nome, ordem: e.ordem, ativo: Boolean(e.ativo) };
    },

    listar(anoId) {
        const elementos = Banco.onde("ano_elemento", (e) => e.id_ano_referencia === anoId);
        return ordenarPor(elementos, (e) => [e.ordem, e.nome]).map(RepoElementos._paraObjeto);
    },

    buscarPorId(anoId, elementoId) {
        const e = Banco.buscar("ano_elemento", elementoId);
        return e && e.id_ano_referencia === anoId ? RepoElementos._paraObjeto(e) : null;
    },

    proximaOrdem(anoId) {
        return _proximaOrdem("ano_elemento", anoId);
    },

    inserir(anoId, { nome, ordem, ativo }) {
        return Banco.inserir("ano_elemento", { id_ano_referencia: anoId, nome, ordem, ativo: Number(ativo) });
    },

    atualizar(elementoId, { nome, ordem, ativo }) {
        Banco.atualizar("ano_elemento", elementoId, { nome, ordem, ativo: Number(ativo) });
    },

    excluir(elementoId) {
        if (Banco.onde("kpas", (k) => k.id_ano_elemento === elementoId).length) return false;
        Banco.excluir("ano_elemento", (e) => e.id === elementoId);
        return true;
    },
};

const RepoKpas = {
    /** KPAs do ano com o nome do nível e do elemento (e a ordem do nível, para ordenar). */
    _doAno(anoId) {
        const niveis = porId(Banco.onde("ano_nivel", (n) => n.id_ano_referencia === anoId));
        const elementos = porId(Banco.todos("ano_elemento"));
        return Banco.onde("kpas", (k) => niveis.has(k.id_ano_nivel) && elementos.has(k.id_ano_elemento)).map((k) => ({
            id: k.id,
            numero: k.numero,
            id_nivel: k.id_ano_nivel,
            nivel: niveis.get(k.id_ano_nivel).nome,
            id_elemento: k.id_ano_elemento,
            elemento: elementos.get(k.id_ano_elemento).nome,
            nome: k.nome,
            ativo: Boolean(k.ativo),
            nivel_ordem: niveis.get(k.id_ano_nivel).ordem,
        }));
    },

    /** Na ordem de apresentação dos níveis e, dentro de cada nível, pelo número da KPA. */
    listar(anoId) {
        return ordenarPor(RepoKpas._doAno(anoId), (k) => [k.nivel_ordem, k.nivel, chaveNumero(k.numero), k.nome])
            .map(({ nivel_ordem, ...kpa }) => kpa);
    },

    buscarPorId(anoId, kpaId) {
        const kpa = RepoKpas._doAno(anoId).find((k) => k.id === kpaId);
        if (!kpa) return null;
        const { nivel_ordem, ...resto } = kpa;
        return resto;
    },

    inserir({ numero, id_nivel, id_elemento, nome, ativo }) {
        return Banco.inserir("kpas", {
            numero, id_ano_nivel: id_nivel, id_ano_elemento: id_elemento, nome, ativo: Number(ativo),
        });
    },

    atualizar(kpaId, { numero, id_nivel, id_elemento, nome, ativo }) {
        Banco.atualizar("kpas", kpaId, {
            numero, id_ano_nivel: id_nivel, id_ano_elemento: id_elemento, nome, ativo: Number(ativo),
        });
    },

    excluir(kpaId) {
        if (Banco.onde("atividades_essenciais", (a) => a.id_kpa === kpaId).length) return false;
        Banco.excluir("kpas", (k) => k.id === kpaId);
        return true;
    },
};

const RepoAtividades = {
    _doAno(anoId) {
        const niveis = porId(Banco.onde("ano_nivel", (n) => n.id_ano_referencia === anoId));
        const kpas = porId(Banco.onde("kpas", (k) => niveis.has(k.id_ano_nivel)));
        return Banco.onde("atividades_essenciais", (a) => kpas.has(a.id_kpa)).map((a) => {
            const kpa = kpas.get(a.id_kpa);
            return {
                id: a.id,
                id_kpa: a.id_kpa,
                kpa_numero: kpa.numero,
                kpa: kpa.nome,
                nome: a.nome,
                ativo: Boolean(a.ativo),
                nivel_ordem: niveis.get(kpa.id_ano_nivel).ordem,
            };
        });
    },

    /** Na mesma ordem das KPAs (nível e número); dentro de cada KPA, na ordem de cadastro. */
    listar(anoId) {
        return ordenarPor(RepoAtividades._doAno(anoId), (a) => [a.nivel_ordem, chaveNumero(a.kpa_numero), a.id])
            .map(({ nivel_ordem, ...atividade }) => atividade);
    },

    buscarPorId(anoId, atividadeId) {
        const atividade = RepoAtividades._doAno(anoId).find((a) => a.id === atividadeId);
        if (!atividade) return null;
        const { nivel_ordem, ...resto } = atividade;
        return resto;
    },

    inserir({ id_kpa, nome, ativo }) {
        return Banco.inserir("atividades_essenciais", { id_kpa, nome, ativo: Number(ativo) });
    },

    atualizar(atividadeId, { id_kpa, nome, ativo }) {
        Banco.atualizar("atividades_essenciais", atividadeId, { id_kpa, nome, ativo: Number(ativo) });
    },

    excluir(atividadeId) {
        if (Banco.onde("avaliacoes_ae", (r) => r.id_atividades === atividadeId).length) return false;
        Banco.excluir("atividades_essenciais", (a) => a.id === atividadeId);
        return true;
    },
};
