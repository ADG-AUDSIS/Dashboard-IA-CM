// Cliente da API do servidor, compartilhado por todas as páginas.

// Indicador de carregamento: aparece enquanto houver requisição em andamento. Só surge se a espera
// passar de ATRASO_MS, para não piscar nas respostas rápidas; enquanto visível, cobre a página e
// impede cliques repetidos (ex.: salvar duas vezes).
const ATRASO_MS = 200;
let pendentes = 0;
let temporizador = null;
let indicador = null;

function criarIndicador() {
    indicador = document.createElement("div");
    indicador.className = "carregando";
    indicador.setAttribute("role", "status");
    indicador.setAttribute("aria-live", "polite");
    const giro = document.createElement("div");
    giro.className = "spinner-border";
    giro.setAttribute("aria-hidden", "true");
    const texto = document.createElement("span");
    texto.textContent = "Carregando...";
    indicador.append(giro, texto);
    document.body.appendChild(indicador);
}

function iniciarCarregamento() {
    pendentes += 1;
    if (pendentes > 1) return;
    temporizador = setTimeout(() => {
        if (!indicador) criarIndicador();
        indicador.classList.add("visivel");
        document.body.setAttribute("aria-busy", "true");
    }, ATRASO_MS);
}

function terminarCarregamento() {
    pendentes -= 1;
    if (pendentes > 0) return;
    clearTimeout(temporizador);
    indicador?.classList.remove("visivel");
    document.body.removeAttribute("aria-busy");
}

export const api = {
    async requisicao(metodo, url, corpo) {
        iniciarCarregamento();
        try {
            return await api.enviar(metodo, url, corpo);
        } finally {
            terminarCarregamento();
        }
    },

    // A página roda no Google Apps Script: em vez de HTTP, chama a função api() do servidor, que encaminha para
    // a rota da URL (apps-script/servidor/comum/Roteador.js). Corpo e resposta trafegam em JSON.
    enviar(metodo, url, corpo) {
        return new Promise((resolver, rejeitar) => {
            google.script.run
                .withSuccessHandler((texto) => {
                    const resposta = JSON.parse(texto);
                    if (resposta.ok) return resolver(resposta.dados);
                    const erro = new Error(resposta.detail || `Erro ${resposta.status}`);
                    erro.status = resposta.status;
                    rejeitar(erro);
                })
                .withFailureHandler((falha) => {
                    rejeitar(new Error(falha?.message || "Não foi possível falar com o servidor. Tente novamente."));
                })
                .api(metodo, url, corpo === undefined ? null : JSON.stringify(corpo));
        });
    },

    get: (url) => api.requisicao("GET", url),
    post: (url, corpo) => api.requisicao("POST", url, corpo ?? {}),
    put: (url, corpo) => api.requisicao("PUT", url, corpo),
    delete: (url) => api.requisicao("DELETE", url),
};
