/**
 * Projeto do painel público: aberto a qualquer pessoa, inclusive sem conta Google (implantação "Qualquer pessoa").
 * Só lê a planilha (o appsscript.json pede apenas o escopo spreadsheets.readonly).
 */

// O painel montado fica no cache até a próxima gravação da área administrativa (versão dos dados) ou, no máximo,
// por este tempo: assim também aparecem as alterações feitas direto na planilha e a virada do ano.
const CACHE_SEGUNDOS = 600;

function doGet() {
    return HtmlService.createHtmlOutputFromFile("index")
        .setTitle("IA-CM Auditoria Interna CGM Rio")
        .addMetaTag("viewport", "width=device-width, initial-scale=1")
        // Permite incorporar o painel em outro site (ex.: Google Sites ou o portal da Controladoria)
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function rotasPublicas() {
    return [
        {
            // Só anos ativos, do atual para trás: ano futuro ou desativado fica restrito à área administrativa
            metodo: "GET", caminho: "/api/publico/painel",
            executar: () => RepoAnos.listar({ ateAno: anoAtual(), somenteAtivos: true }).map((a) => ({ id: a.id, ano: a.ano })),
        },
        {
            // Meta x realizado do nível em implementação, do ano atual até o último ano com meta cadastrada
            metodo: "GET", caminho: "/api/publico/painel/metas",
            executar: () => ServicoPainel.evolucaoMetas(),
        },
        {
            // Matriz IA-CM do ano, nível atual, nível em implementação e associações
            metodo: "GET", caminho: "/api/publico/painel/{ano_id}",
            executar: ({ params }) => {
                const ano = RepoAnos.buscarComData(params.ano_id);
                if (!ano || ano.ano > anoAtual() || !ano.ativo) throw new ErroHttp(404, "Avaliação não encontrada.");
                return ServicoPainel.painel(ano);
            },
        },
    ];
}

/** Chamada pelo frontend (google.script.run.api); só aceita leitura. */
function api(metodo, url) {
    if (metodo !== "GET") return JSON.stringify({ ok: false, status: 405, detail: "Operação não permitida." });
    const cache = CacheService.getScriptCache();
    let chave = null;
    try {
        chave = `painel:${Banco.versao()}:${url}`;
        const guardada = cache.get(chave);
        if (guardada) return guardada;
    } catch (erro) {
        console.error(`Cache do painel: ${erro.stack || erro}`);
    }
    const resposta = executarRota(rotasPublicas(), metodo, url, null, null);
    if (chave && JSON.parse(resposta).ok) {
        try {
            cache.put(chave, resposta, CACHE_SEGUNDOS);
        } catch (_) {
            // Resposta maior que o limite do cache (100 KB): segue sem cache
        }
    }
    return resposta;
}
