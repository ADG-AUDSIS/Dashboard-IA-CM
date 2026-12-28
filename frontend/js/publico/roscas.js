// Gráficos de rosca (Chart.js) das associações das atividades a papéis de trabalho e instrumentos referenciais.
// No card: os 6 mais associados e "Outros", com o total no centro. Clicar no card abre a janela com a
// tabela de todos.
const TIPOS = {
    papeis: { titulo: "Papéis de Trabalho", item: "papel de trabalho" },
    instrumentos: { titulo: "Instrumentos Referenciais", item: "instrumento referencial" },
};
const NO_CARD = 6;
const CORES = ["#004a80", "#198754", "#f0b400", "#6f42c1", "#0dcaf0", "#fd7e14"];
const COR_OUTROS = "#adb5bd";
const COR_VAZIO = "#e9ecef";
const OUTROS_NA_DICA = 8;  // itens de "Outros" listados ao passar o mouse na legenda

const graficos = {};
let vinculos = { papeis: [], instrumentos: [] };
let ano = "";

const modal = new bootstrap.Modal(document.getElementById("modal-rosca"));

function percentual(parte, total) {
    const valor = total ? (100 * parte) / total : 0;
    return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

// Total no centro da rosca, desenhado no próprio gráfico antes do tooltip (assim o tooltip fica por cima dele)
const totalNoCentro = {
    id: "totalNoCentro",
    afterDatasetsDraw(chart, _args, { total }) {
        const { ctx, chartArea } = chart;
        const x = (chartArea.left + chartArea.right) / 2;
        const y = (chartArea.top + chartArea.bottom) / 2;
        const estilo = getComputedStyle(document.body);
        // Tamanho proporcional à rosca, para caber no furo também no gráfico estreito do card
        const tamanho = Math.round(Math.min(28, (chartArea.right - chartArea.left) * 0.2));
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = estilo.getPropertyValue("--cor-primaria").trim();
        ctx.font = `700 ${tamanho}px ${estilo.fontFamily}`;
        ctx.fillText(String(total), x, y - tamanho * 0.3);
        ctx.fillStyle = estilo.getPropertyValue("--bs-secondary-color").trim();
        ctx.font = `400 ${Math.max(10, Math.round(tamanho * 0.45))}px ${estilo.fontFamily}`;
        ctx.fillText("Total", x, y + tamanho * 0.55);
        ctx.restore();
    },
};

// Composição da fatia "Outros" (vazia para as demais), mostrada ao passar o mouse na legenda
function linhasOutros(fatia) {
    if (!fatia.itens) return [];
    const linhas = fatia.itens.slice(0, OUTROS_NA_DICA).map((i) => `• ${i.nome}: ${i.quantidade}`);
    const restantes = fatia.itens.length - OUTROS_NA_DICA;
    if (restantes > 0) linhas.push(`… e mais ${restantes}`);
    return linhas;
}

// Legenda ao lado da rosca: cor, nome (cortado com "…" se não couber) e percentual.
// O nome completo e a quantidade aparecem ao passar o mouse.
function renderizarLegenda(lista, fatias) {
    const total = totalDe(fatias);
    lista.replaceChildren();
    if (total === 0) {
        const vazio = document.createElement("li");
        vazio.className = "text-body-secondary";
        vazio.textContent = "Sem associações neste ano.";
        lista.appendChild(vazio);
        return;
    }
    for (const fatia of fatias) {
        const li = document.createElement("li");
        li.title = [`${fatia.rotulo} — Quantidade: ${fatia.quantidade} (${percentual(fatia.quantidade, total)})`,
            ...linhasOutros(fatia)].join("\n");
        const cor = document.createElement("span");
        cor.className = "cor";
        cor.style.background = fatia.cor;
        const nome = document.createElement("span");
        nome.className = "nome";
        nome.textContent = fatia.rotulo;
        const pct = document.createElement("span");
        pct.className = "pct";
        pct.textContent = percentual(fatia.quantidade, total);
        li.append(cor, nome, pct);
        lista.appendChild(li);
    }
}

// fatias: [{ rotulo, quantidade, cor, itens? }]. O gráfico não reage ao mouse: os detalhes ficam na legenda
// e na janela (clique no card).
function criarGrafico(canvas, fatias) {
    const total = fatias.reduce((soma, f) => soma + f.quantidade, 0);
    const vazio = total === 0;
    return new Chart(canvas, {
        type: "doughnut",
        plugins: [totalNoCentro],
        data: {
            labels: vazio ? ["Sem associações"] : fatias.map((f) => f.rotulo),
            datasets: [{
                data: vazio ? [1] : fatias.map((f) => f.quantidade),
                backgroundColor: vazio ? [COR_VAZIO] : fatias.map((f) => f.cor),
                borderColor: "#fff",
                borderWidth: 2,
            }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "68%",
            layout: { padding: 2 },  // pouca folga: a rosca ocupa quase toda a coluna
            events: [],  // sem tooltip nem destaque ao passar o mouse; o clique segue para o card
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false },
                totalNoCentro: { total },
            },
        },
    });
}

function totalDe(itens) {
    return itens.reduce((soma, i) => soma + i.quantidade, 0);
}

// Maior quantidade primeiro e, no empate, por nome (com acentos na ordem do português)
function ordenar(itens) {
    return [...itens].sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, "pt-BR"));
}

// Os itens já vêm ordenados (ordenar)
function fatiasDoCard(itens) {
    const associados = itens.filter((i) => i.quantidade > 0);
    const fatias = associados.slice(0, NO_CARD).map((i, indice) => ({
        rotulo: i.nome, quantidade: i.quantidade, cor: CORES[indice],
    }));
    const outros = associados.slice(NO_CARD);
    if (outros.length) fatias.push({ rotulo: "Outros", quantidade: totalDe(outros), cor: COR_OUTROS, itens: outros });
    return fatias;
}

export function renderizarRoscas(painel) {
    vinculos = { papeis: ordenar(painel.vinculos.papeis), instrumentos: ordenar(painel.vinculos.instrumentos) };
    ano = painel.ano;
    for (const tipo of Object.keys(TIPOS)) {
        const fatias = fatiasDoCard(vinculos[tipo]);
        graficos[tipo]?.destroy();
        graficos[tipo] = criarGrafico(document.getElementById(`grafico-${tipo}`), fatias);
        renderizarLegenda(document.getElementById(`legenda-${tipo}`), fatias);
    }
}

function criarLinhaTabela(item, total) {
    const tr = document.createElement("tr");
    const nome = document.createElement("td");
    nome.textContent = item.nome;
    const quantidade = document.createElement("td");
    quantidade.className = "text-end";
    quantidade.textContent = item.quantidade;
    const pct = document.createElement("td");
    pct.className = "text-end text-nowrap";
    pct.textContent = percentual(item.quantidade, total);
    tr.append(nome, quantidade, pct);
    return tr;
}

function abrirModal(tipo) {
    const itens = vinculos[tipo];
    const total = totalDe(itens);
    document.getElementById("modal-rosca-titulo").textContent = `${TIPOS[tipo].titulo} – ${ano}`;
    document.getElementById("total-modal").textContent = total;
    document.getElementById("total-modal-pct").textContent = percentual(total, total);
    const tbody = document.getElementById("tabela-modal");
    tbody.replaceChildren(...itens.map((item) => criarLinhaTabela(item, total)));
    if (itens.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 3;
        td.className = "text-center text-body-secondary py-3";
        td.textContent = `Nenhum ${TIPOS[tipo].item} cadastrado.`;
        tr.appendChild(td);
        tbody.appendChild(tr);
    }
    modal.show();
}

for (const tipo of Object.keys(TIPOS)) {
    const cartao = document.getElementById(`cartao-${tipo}`);
    cartao.addEventListener("click", () => abrirModal(tipo));
    cartao.addEventListener("keydown", (evento) => {
        if (evento.key === "Enter" || evento.key === " ") {
            evento.preventDefault();
            abrirModal(tipo);
        }
    });
}
