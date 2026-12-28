/**
 * Roteador das chamadas do frontend. O navegador não faz requisições HTTP ao Apps Script: o api.js do frontend chama
 * google.script.run.api(metodo, url, corpo) e cada projeto (público e administrativo) tem a sua função api(), que
 * repassa para executarRota() com as rotas dele. Assim o frontend continua usando as mesmas URLs (/api/...).
 *
 * Rota: { metodo, caminho, permissao?, executar(requisicao) }. No caminho, {nome} casa com um número e chega em
 * requisicao.params.nome. requisicao também traz corpo (objeto já lido do JSON) e o que o contexto() devolver.
 *
 * A resposta é sempre um JSON { ok: true, dados } ou { ok: false, status, detail }.
 */

const ESPERA_TRAVA_MS = 30000;

function compilarCaminho(caminho) {
    const nomes = [];
    const padrao = caminho.replace(/\{(\w+)\}/g, (_, nome) => {
        nomes.push(nome);
        return "(\\d+)";
    });
    return { regex: new RegExp(`^${padrao}$`), nomes };
}

function encontrarRota(rotas, metodo, url) {
    const caminho = String(url).split("?")[0];
    for (const rota of rotas) {
        if (rota.metodo !== metodo) continue;
        const { regex, nomes } = compilarCaminho(rota.caminho);
        const casou = regex.exec(caminho);
        if (casou) {
            const params = {};
            nomes.forEach((nome, i) => (params[nome] = Number(casou[i + 1])));
            return { rota, params };
        }
    }
    return null;
}

/**
 * @param rotas    lista de rotas do projeto
 * @param contexto função chamada antes da rota (ex.: identifica o usuário); recebe a rota e devolve campos
 *                 extras para a requisição. Pode lançar ErroHttp para recusar.
 */
function executarRota(rotas, metodo, url, corpoJson, contexto) {
    let trava = null;
    try {
        const encontrada = encontrarRota(rotas, metodo, url);
        if (!encontrada) throw new ErroHttp(404, "Recurso não encontrado.");
        // Quem altera dados espera a vez: as leituras e gravações da requisição ficam todas dentro da trava
        if (metodo !== "GET") {
            trava = LockService.getScriptLock();
            if (!trava.tryLock(ESPERA_TRAVA_MS)) {
                trava = null;
                throw new ErroHttp(503, "O sistema está ocupado com outra gravação. Tente novamente em instantes.");
            }
        }
        let corpo = null;
        try {
            corpo = corpoJson ? JSON.parse(corpoJson) : null;
        } catch (_) {
            throw new ErroHttp(400, "Dados enviados em formato inválido.");
        }
        const requisicao = { params: encontrada.params, corpo, ...(contexto ? contexto(encontrada.rota) : {}) };
        const dados = encontrada.rota.executar(requisicao);
        if (trava) Banco.gravar();
        return JSON.stringify({ ok: true, dados: dados ?? null });
    } catch (erro) {
        if (erro instanceof ErroHttp) return JSON.stringify({ ok: false, status: erro.status, detail: erro.message });
        console.error(`${metodo} ${url}: ${erro.stack || erro}`);
        return JSON.stringify({ ok: false, status: 500, detail: "Erro interno no servidor. Tente novamente." });
    } finally {
        if (trava) trava.releaseLock();
    }
}
