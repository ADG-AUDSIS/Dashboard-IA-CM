/**
 * Validação dos dados recebidos (o papel dos modelos Pydantic da versão anterior). Cada função lê um campo do
 * corpo da requisição e devolve o valor já convertido, ou recusa (422) com uma mensagem para o usuário.
 */
const Validar = {
    _erro(rotulo, regra) {
        throw new ErroHttp(422, `${rotulo}: ${regra}.`);
    },

    corpo(corpo) {
        if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) throw new ErroHttp(422, "Dados não informados.");
        return corpo;
    },

    /** Texto obrigatório, sem espaços nas pontas. */
    texto(corpo, campo, rotulo, maximo) {
        const valor = corpo[campo];
        if (typeof valor !== "string" || !valor.trim()) Validar._erro(rotulo, "preenchimento obrigatório");
        if (valor.length > maximo) Validar._erro(rotulo, `no máximo ${maximo} caracteres`);
        return valor.trim();
    },

    /** Número inteiro; `opcional` aceita null/ausente (devolve null). */
    inteiro(corpo, campo, rotulo, { minimo = -Infinity, maximo = Infinity, opcional = false } = {}) {
        const valor = corpo[campo];
        if (valor === null || valor === undefined) {
            if (opcional) return null;
            Validar._erro(rotulo, "preenchimento obrigatório");
        }
        if (!Number.isInteger(valor)) Validar._erro(rotulo, "informe um número inteiro");
        if (valor < minimo || valor > maximo) Validar._erro(rotulo, `informe um valor entre ${minimo} e ${maximo}`);
        return valor;
    },

    /** Número (pode ter casas decimais) ou null. */
    numeroOpcional(corpo, campo, rotulo, minimo, maximo) {
        const valor = corpo[campo];
        if (valor === null || valor === undefined) return null;
        if (typeof valor !== "number" || !Number.isFinite(valor)) Validar._erro(rotulo, "informe um número");
        if (valor < minimo || valor > maximo) Validar._erro(rotulo, `informe um valor entre ${minimo} e ${maximo}`);
        return valor;
    },

    booleano(corpo, campo, rotulo, padrao) {
        const valor = corpo[campo];
        if (valor === undefined) return padrao;
        if (typeof valor !== "boolean") Validar._erro(rotulo, "valor inválido");
        return valor;
    },

    /** true (Sim), false (Não) ou null (Não avaliado). */
    booleanoOuNulo(objeto, campo, rotulo) {
        const valor = objeto[campo];
        if (valor === null || valor === undefined) return null;
        if (typeof valor !== "boolean") Validar._erro(rotulo, "valor inválido");
        return valor;
    },

    listaDeIds(objeto, campo, rotulo) {
        const valor = objeto[campo] ?? [];
        if (!Array.isArray(valor) || !valor.every((id) => Number.isInteger(id) && id >= 1)) Validar._erro(rotulo, "lista inválida");
        return new Set(valor);
    },

    email(corpo, campo, rotulo) {
        const valor = Validar.texto(corpo, campo, rotulo, 254);
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(valor)) Validar._erro(rotulo, "informe um e-mail válido");
        return normalizarEmail(valor);
    },
};
