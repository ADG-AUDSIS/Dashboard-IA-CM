// Utilitários compartilhados pelos dois projetos (painel público e área administrativa).

/** Erro com o status HTTP e a mensagem que o frontend mostra ao usuário (equivale ao HTTPException do FastAPI). */
class ErroHttp extends Error {
    constructor(status, mensagem) {
        super(mensagem);
        this.status = status;
    }
}

/** Momento atual em epoch (segundos), como as datas gravadas na planilha. */
function agora() {
    return Math.floor(Date.now() / 1000);
}

/** Ano atual no fuso do projeto (appsscript.json: America/Sao_Paulo). */
function anoAtual() {
    return Number(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy"));
}

function normalizarEmail(email) {
    return String(email ?? "").trim().toLowerCase();
}

/** Compara os trechos numéricos como números: 2.9 vem antes de 2.10. */
function chaveNumero(numero) {
    return String(numero)
        .split(/(\d+)/)
        .map((parte, indice) => (indice % 2 === 1 ? Number(parte) : parte));
}

/** Comparação no estilo do Python: números, textos e listas (elemento a elemento). */
function comparar(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) {
        for (let i = 0; i < Math.min(a.length, b.length); i++) {
            const diferenca = comparar(a[i], b[i]);
            if (diferenca) return diferenca;
        }
        return a.length - b.length;
    }
    if (typeof a === "number" && typeof b === "number") return a - b;
    return a < b ? -1 : a > b ? 1 : 0;
}

/** Nova lista ordenada pela chave (função que devolve um valor ou uma lista de valores). */
function ordenarPor(lista, chave) {
    return [...lista].sort((a, b) => comparar(chave(a), chave(b)));
}

/** Mapa id -> registro. */
function porId(lista) {
    return new Map(lista.map((registro) => [registro.id, registro]));
}

function escaparHtml(texto) {
    return String(texto).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
