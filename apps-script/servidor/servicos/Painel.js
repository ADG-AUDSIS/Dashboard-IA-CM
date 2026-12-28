/** Regras do painel público: situação de cada KPA, nível atual, nível em implementação e evolução das metas. */

const INSTITUCIONALIZADO = "institucionalizado";          // verde: todas as atividades com existência e institucionalização Sim
const NAO_INSTITUCIONALIZADO = "nao_institucionalizado";  // amarelo: todas com existência Sim, alguma institucionalização Não
const NAO_EXISTE = "nao_existe";                          // vermelho: alguma atividade com existência Não
const NAO_AVALIADO = "nao_avaliado";                      // azul: alguma atividade ainda sem resposta

const ServicoPainel = {
    situacaoKpa(atividades) {
        if (!atividades.length) return NAO_AVALIADO;
        if (atividades.some((a) => a.existencia === false)) return NAO_EXISTE;
        if (atividades.some((a) => a.existencia === null || a.institucionalizacao === null)) return NAO_AVALIADO;
        if (atividades.every((a) => a.institucionalizacao)) return INSTITUCIONALIZADO;
        return NAO_INSTITUCIONALIZADO;
    },

    _percentual(parte, total) {
        return total ? Math.round((1000 * parte) / total) / 10 : 0;
    },

    _contar(atividades, condicao) {
        return atividades.filter(condicao).length;
    },

    _resumoKpa(kpa) {
        const { atividades } = kpa;
        const total = atividades.length;
        const contar = (condicao) => ServicoPainel._percentual(ServicoPainel._contar(atividades, condicao), total);
        return {
            numero: kpa.numero,
            nome: kpa.nome,
            situacao: ServicoPainel.situacaoKpa(atividades),
            existencia: contar((a) => a.existencia === true),
            institucionalizacao: contar((a) => a.institucionalizacao === true),
            // Progresso: atividades com existência e institucionalização Sim
            progresso: contar((a) => a.existencia === true && a.institucionalizacao === true),
        };
    },

    /**
     * Elementos, linhas da matriz (uma por nível, do menor para o maior), nível atual e nível em implementação.
     *
     * O primeiro nível (Nível 1 – Inicial) não tem KPAs e conta sempre como alcançado.
     * Nível atual: último nível, a partir do primeiro, com todas as KPAs institucionalizadas, sem saltos.
     * Nível em implementação: o seguinte ao atual (null se o atual for o último).
     */
    _niveisDoAno(anoId) {
        const niveis = RepoAnos.niveis(anoId);
        const elementos = RepoAnos.elementos(anoId);
        const kpas = RepoAvaliadas.kpasComAtividades(anoId);

        const porNivel = new Map();
        for (const kpa of kpas) {
            if (!porNivel.has(kpa.id_nivel)) porNivel.set(kpa.id_nivel, []);
            porNivel.get(kpa.id_nivel).push(kpa);
        }

        const linhas = niveis.map((nivel, indice) => {
            const kpasNivel = porNivel.get(nivel.id) ?? [];
            const resumos = kpasNivel.map(ServicoPainel._resumoKpa);
            const celulas = new Map(elementos.map((e) => [e.id, []]));
            kpasNivel.forEach((kpa, i) => {
                if (!celulas.has(kpa.id_elemento)) celulas.set(kpa.id_elemento, []);
                celulas.get(kpa.id_elemento).push(resumos[i]);
            });
            const atividades = kpasNivel.flatMap((k) => k.atividades);
            const percentual = (condicao) =>
                ServicoPainel._percentual(ServicoPainel._contar(atividades, condicao), atividades.length);
            return {
                id: nivel.id,
                numero: indice + 1,
                nome: nivel.nome,
                inicial: indice === 0,
                kpas: resumos,
                celulas: elementos.map((e) => celulas.get(e.id)),
                // Percentual das atividades do nível com Sim em cada campo (comparado com as metas do nível)
                existencia: percentual((a) => a.existencia === true),
                institucionalizacao: percentual((a) => a.institucionalizacao === true),
            };
        });

        let atual = null;
        for (const linha of linhas) {
            const alcancado = linha.kpas.length && linha.kpas.every((k) => k.situacao === INSTITUCIONALIZADO);
            if (!linha.inicial && !alcancado) break;
            atual = linha;
        }
        const implementacao = atual && atual.numero < linhas.length ? linhas[atual.numero] : null;
        return { elementos, linhas, atual, implementacao };
    },

    /** Matriz do ano (níveis do maior para o menor, KPAs por elemento) e os indicadores. */
    painel(ano) {
        const { elementos, linhas, atual, implementacao } = ServicoPainel._niveisDoAno(ano.id);
        const nivel = (linha) => (linha ? { numero: linha.numero, nome: linha.nome } : null);
        return {
            id: ano.id,
            ano: ano.ano,
            data_atualizacao: ano.data_atualizacao,
            elementos,
            niveis: [...linhas].reverse().map(({ id, numero, nome, inicial, celulas }) => ({ id, numero, nome, inicial, celulas })),
            nivel_atual: nivel(atual),
            // Associações das atividades a papéis de trabalho e instrumentos referenciais (gráficos de rosca)
            vinculos: {
                papeis: RepoAvaliadas.contagemVinculos(ano.id, "papeis"),
                instrumentos: RepoAvaliadas.contagemVinculos(ano.id, "instrumentos"),
            },
            nivel_implementacao: nivel(implementacao),
        };
    },

    /**
     * Meta x realizado (existência e institucionalização) do nível em implementação, ano a ano, do ano atual até
     * o último ano com meta cadastrada. Entram só anos ativos.
     *
     * Em cada ano vale o nível em implementação naquele ano. Anos futuros ainda não foram avaliados: usam o nível
     * em implementação hoje (no ano atual ou, se ele ainda não estiver cadastrado, no último ano anterior) e não
     * têm realizado.
     */
    evolucaoMetas() {
        const atual = anoAtual();
        const base = RepoAnos.listar({ ateAno: atual, somenteAtivos: true })[0] ?? null;
        const implementacaoBase = base ? ServicoPainel._niveisDoAno(base.id).implementacao : null;
        const numeroBase = implementacaoBase ? implementacaoBase.numero : null;

        const linhas = [];
        for (const ano of ordenarPor(RepoAnos.listar({ somenteAtivos: true }), (a) => a.ano)) {
            if (ano.ano < atual) continue;
            let { linhas: niveis, implementacao } = ServicoPainel._niveisDoAno(ano.id);
            const futuro = ano.ano > atual;
            if (futuro) implementacao = niveis.find((n) => n.numero === numeroBase) ?? null;
            if (!implementacao) continue;
            const metas = RepoNiveis.buscarPorId(ano.id, implementacao.id);
            linhas.push({
                ano: ano.ano,
                nivel: { numero: implementacao.numero, nome: implementacao.nome },
                meta_existencia: metas.meta_existencia,
                meta_institucionalizacao: metas.meta_institucionalizacao,
                existencia: futuro ? null : implementacao.existencia,
                institucionalizacao: futuro ? null : implementacao.institucionalizacao,
            });
        }
        // Até o último ano com alguma meta cadastrada
        let ultimoComMeta = -1;
        linhas.forEach((l, i) => {
            if (l.meta_existencia !== null || l.meta_institucionalizacao !== null) ultimoComMeta = i;
        });
        return linhas.slice(0, ultimoComMeta + 1);
    },
};
