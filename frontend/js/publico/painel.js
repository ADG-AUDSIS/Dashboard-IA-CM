import { api } from "../comum/api.js";
import { criarCelula, esconder, linhaVazia, mostrar, mostrarMensagem } from "../comum/ui.js";
import { renderizarRoscas } from "./roscas.js";

// Texto fixo do Nível 1 – Inicial (não tem KPAs)
const TEXTO_NIVEL_INICIAL =
    "Ad hoc não estruturado; auditorias isoladas ou revisão de documentos e transações com finalidade de aferir " +
    "correção e conformidade; produtos dependem de habilidades específicas de indivíduos que estão ocupando as " +
    "posições; ausência de práticas profissionais estabelecidas, além das fornecidas por associações profissionais; " +
    "financiamento aprovado por gerência, quando necessário; falta de infraestrutura; auditores provavelmente são " +
    "parte de uma unidade organizacional maior; nenhuma capacidade estabelecida; portanto, inexistência de " +
    "macroprocessos-chave.";

const SITUACOES = {
    institucionalizado: "Institucionalizado",
    nao_institucionalizado: "Não institucionalizado",
    nao_existe: "Não existe",
    nao_avaliado: "Não avaliado",
};

const seletorAno = document.getElementById("ano");
const mensagem = document.getElementById("mensagem");
const el = (id) => document.getElementById(id);

const percentual = (valor) => `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

function renderizarIndicadores(painel) {
    el("data-atualizacao").textContent = painel.data_atualizacao
        ? new Date(painel.data_atualizacao * 1000).toLocaleDateString("pt-BR")
        : "—";
    el("atual-nome").textContent = painel.nivel_atual?.nome ?? "—";

    const implementacao = painel.nivel_implementacao;
    (implementacao ? mostrar : esconder)(el("cartao-implementacao"));
    if (implementacao) el("implementacao-nome").textContent = implementacao.nome;
}

// Meta x realizado: uma linha por ano; ano futuro ainda não tem realizado
function renderizarMetas(metas) {
    for (const tipo of ["existencia", "institucionalizacao"]) {
        const tbody = el(`metas-${tipo}`);
        tbody.replaceChildren();
        if (metas.length === 0) {
            linhaVazia(tbody, 4, "Nenhuma meta cadastrada.");
            continue;
        }
        for (const linha of metas) {
            const meta = linha[`meta_${tipo}`];
            const realizado = linha[tipo];
            const celulaRealizado = criarCelula(realizado === null ? "—" : percentual(realizado), "text-end");
            if (realizado !== null && meta !== null) {
                celulaRealizado.classList.add(realizado >= meta ? "atingida" : "abaixo");
                celulaRealizado.title = realizado >= meta ? "Meta atingida" : "Abaixo da meta";
            }
            const nivel = criarCelula(`Nível ${linha.nivel.numero}`, "text-nowrap");
            nivel.title = linha.nivel.nome;
            const tr = document.createElement("tr");
            tr.append(
                criarCelula(linha.ano, "fw-semibold"),
                nivel,
                criarCelula(meta === null ? "—" : percentual(meta), "text-end"),
                celulaRealizado,
            );
            tbody.appendChild(tr);
        }
    }
}

function criarKpa(kpa) {
    const div = document.createElement("div");
    div.className = `kpa kpa-${kpa.situacao}`;
    div.title = SITUACOES[kpa.situacao];
    // Número da KPA com o progresso (atividades com existência e institucionalização Sim)
    const numero = document.createElement("strong");
    numero.textContent = `KPA ${kpa.numero} - ${percentual(kpa.progresso)}`;
    // No pé da célula: E (existência) à esquerda e I (institucionalização) à direita
    const percentuais = document.createElement("div");
    percentuais.className = "percentuais";
    for (const [sigla, nome, valor] of [["E", "Existência", kpa.existencia], ["I", "Institucionalização", kpa.institucionalizacao]]) {
        const span = document.createElement("span");
        const abreviacao = document.createElement("abbr");
        abreviacao.title = nome;
        abreviacao.textContent = sigla;
        span.append(abreviacao, `: ${percentual(valor)}`);
        percentuais.appendChild(span);
    }
    div.append(numero, kpa.nome, percentuais);
    return div;
}

function renderizarMatriz(painel) {
    const cabecalho = el("matriz-cabecalho");
    const corpo = el("matriz-corpo");
    // Quantidade de colunas do grid da matriz (publico.css)
    cabecalho.closest("table").style.setProperty("--colunas", Math.max(painel.elementos.length, 1));
    cabecalho.replaceChildren(cabecalho.firstElementChild);
    for (const elemento of painel.elementos) {
        const th = document.createElement("th");
        th.textContent = elemento.nome;
        cabecalho.appendChild(th);
    }

    corpo.replaceChildren();
    if (painel.niveis.length === 0) {
        linhaVazia(corpo, painel.elementos.length + 1, "Nenhum nível vinculado a esta avaliação.");
        return;
    }
    for (const nivel of painel.niveis) {
        const tr = document.createElement("tr");
        const th = document.createElement("th");
        th.scope = "row";
        th.textContent = nivel.nome;
        tr.appendChild(th);
        if (nivel.inicial) {
            // O nível inicial conta sempre como alcançado
            const td = criarCelula(TEXTO_NIVEL_INICIAL, "nivel-inicial");
            td.colSpan = Math.max(painel.elementos.length, 1);
            tr.appendChild(td);
        } else {
            for (const kpas of nivel.celulas) {
                const div = document.createElement("div");
                div.className = "kpas";
                div.append(...kpas.map(criarKpa));
                tr.appendChild(criarCelula(div));
            }
        }
        corpo.appendChild(tr);
    }
}

async function carregarPainel() {
    try {
        const painel = await api.get(`/api/publico/painel/${seletorAno.value}`);
        esconder(mensagem);
        renderizarIndicadores(painel);
        renderizarMatriz(painel);
        renderizarRoscas(painel);
    } catch (erro) {
        mostrarMensagem(mensagem, `Não foi possível carregar os dados: ${erro.message}`, "erro");
    }
}

async function carregar() {
    try {
        const avaliacoes = await api.get("/api/publico/painel");
        seletorAno.replaceChildren(...avaliacoes.map((a) => new Option(a.ano, a.id)));
        if (avaliacoes.length === 0) {
            seletorAno.appendChild(new Option("Nenhuma avaliação", ""));
            el("matriz-corpo").replaceChildren();
            mostrarMensagem(mensagem, "Ainda não há avaliações cadastradas.");
            return;
        }
        seletorAno.disabled = false;
        // As metas não dependem do ano escolhido: carregam uma vez só
        const [metas] = await Promise.all([api.get("/api/publico/painel/metas"), carregarPainel()]);
        renderizarMetas(metas);
    } catch (erro) {
        mostrarMensagem(mensagem, `Não foi possível carregar os dados: ${erro.message}`, "erro");
    }
}

seletorAno.addEventListener("change", carregarPainel);
carregar();
