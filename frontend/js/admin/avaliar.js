// Avaliação (perfil Auditoria): escolhe o ano e o nível; aparecem as KPAs do nível agrupadas por elemento,
// cada uma com a tabela das suas atividades. Para cada atividade informa existência e institucionalização
// (Não avaliado / Sim / Não) e, numa janela, os instrumentos referenciais e papéis de trabalho associados
// (0 ou mais de cada). Salvar grava o conjunto do nível.
// Regra: um nível só pode ser avaliado depois que os anteriores tiverem todas as atividades com Sim ou Não
// nos dois campos; e, depois que um nível posterior tem alguma resposta, os anteriores não aceitam mais
// "Não avaliado" (o servidor também confere as duas regras).
// Aparecem o ano atual e os anteriores; se o ano atual não existir, o botão "Avaliar ano ..." o cria,
// copiando a estrutura do ano mais recente.
import { api } from "../comum/api.js";
import { criarCelula, esconder, mostrar } from "../comum/ui.js";
import { chamar, confirmar, sucesso } from "./comum.js";

const selectAno = document.getElementById("avaliar-ano");
const selectNivel = document.getElementById("avaliar-nivel");
const avisoVazio = document.getElementById("avaliar-vazio");
const avisoInativo = document.getElementById("avaliar-inativo");
const avisoBloqueio = document.getElementById("avaliar-bloqueio");
const formAvaliar = document.getElementById("form-avaliar");
const blocoElementos = document.getElementById("avaliar-elementos");
const avisoTravado = document.getElementById("avaliar-travado");
const situacao = document.getElementById("avaliar-situacao");
const blocoCriarAno = document.getElementById("avaliar-criar-ano-bloco");
const botaoCriarAno = document.getElementById("avaliar-criar-ano");

// Valor do rádio -> valor gravado: "" = não avaliado (null), "1" = sim (true), "0" = não (false)
const OPCOES = [
    { rotulo: "Não avaliado", valor: "", classe: "btn-outline-secondary" },
    { rotulo: "Sim", valor: "1", classe: "btn-outline-success" },
    { rotulo: "Não", valor: "0", classe: "btn-outline-danger" },
];
const CAMPOS = [
    { campo: "existencia", nome: "Existência" },
    { campo: "institucionalizacao", nome: "Institucionalização" },
];

// Listas que podem ser associadas a cada atividade; o rótulo aparece no botão e na janela
const TIPOS_VINCULO = [
    { tipo: "instrumentos", icone: "book", singular: "instrumento", plural: "instrumentos" },
    { tipo: "papeis", icone: "file-earmark-text", singular: "papel", plural: "papéis" },
];

let niveis = [];
let idsAtividades = [];
let opcoesNivel = OPCOES;
let alterado = false;
// Instrumentos e papéis cadastrados ({ instrumentos: [...], papeis: [...] }), incluindo os inativos
let opcoesVinculos = { instrumentos: [], papeis: [] };
// Vínculos de cada atividade do nível na tela: id da atividade -> { instrumentos: Set, papeis: Set }
let vinculos = new Map();

const elementoModalVinculos = document.getElementById("modal-vinculos");
const modalVinculos = new bootstrap.Modal(elementoModalVinculos);
let atividadeNaJanela = null;

function marcarAlterado(sim) {
    alterado = sim;
    situacao.textContent = sim ? "Alterações não salvas" : "";
    situacao.className = `small ms-auto ${sim ? "text-warning-emphasis fw-semibold" : ""}`;
}

// Antes de trocar de ano ou de nível: se houver marcação não salva, pergunta se pode descartar.
async function podeSair() {
    if (!alterado) return true;
    const descartar = await confirmar("Há marcações não salvas neste nível. Deseja descartá-las?", {
        botao: "Descartar",
        classe: "btn-warning",
    });
    if (descartar) marcarAlterado(false);
    return descartar;
}

function paraValor(resposta) {
    return resposta === null ? "" : resposta ? "1" : "0";
}

function paraResposta(valor) {
    return valor === "" ? null : valor === "1";
}

function criarEscolha(atividade, { campo, nome }) {
    const grupo = document.createElement("div");
    grupo.className = "btn-group btn-group-sm";
    grupo.setAttribute("role", "radiogroup");
    grupo.setAttribute("aria-label", `${nome}: ${atividade.nome}`);
    const atual = paraValor(atividade[campo]);
    for (const opcao of opcoesNivel) {
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.className = "btn-check";
        radio.name = `${campo}-${atividade.id}`;
        radio.id = `${campo}-${atividade.id}-${opcao.valor || "nao-avaliado"}`;
        radio.value = opcao.valor;
        radio.autocomplete = "off";
        radio.checked = opcao.valor === atual;
        const rotulo = document.createElement("label");
        rotulo.className = `btn ${opcao.classe}`;
        rotulo.htmlFor = radio.id;
        rotulo.textContent = opcao.rotulo;
        grupo.append(radio, rotulo);
    }
    return grupo;
}

// Texto do botão de cada atividade: quantos instrumentos e papéis estão associados
function atualizarBotaoVinculos(botao, atividadeId) {
    const atual = vinculos.get(atividadeId);
    botao.replaceChildren();
    const nomes = [];
    for (const { tipo, icone } of TIPOS_VINCULO) {
        if (atual[tipo].size === 0) continue;
        const item = document.createElement("span");
        item.className = "text-nowrap me-2";
        const i = document.createElement("i");
        i.className = `bi bi-${icone} me-1`;
        item.append(i, atual[tipo].size);
        botao.appendChild(item);
        nomes.push(...opcoesVinculos[tipo].filter((o) => atual[tipo].has(o.id)).map((o) => o.nome));
    }
    if (nomes.length === 0) {
        const i = document.createElement("i");
        i.className = "bi bi-paperclip me-1";
        botao.append(i, "Associar");
    }
    botao.title = nomes.length ? nomes.join("\n") : "Associar instrumentos referenciais e papéis de trabalho";
    botao.classList.toggle("btn-outline-primary", nomes.length > 0);
    botao.classList.toggle("btn-outline-secondary", nomes.length === 0);
}

function criarBotaoVinculos(atividade) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "btn btn-sm";
    atualizarBotaoVinculos(botao, atividade.id);
    botao.addEventListener("click", () => abrirVinculos(atividade, botao));
    return botao;
}

// Lista de caixas de seleção: ativos e, dos inativos, só os que já estão associados
function preencherListaVinculos(tipo, selecionados) {
    const lista = document.getElementById(`modal-vinculos-${tipo}`);
    lista.replaceChildren();
    for (const opcao of opcoesVinculos[tipo]) {
        if (!opcao.ativo && !selecionados.has(opcao.id)) continue;
        const div = document.createElement("div");
        div.className = "form-check";
        const caixa = document.createElement("input");
        caixa.type = "checkbox";
        caixa.className = "form-check-input";
        caixa.id = `vinculo-${tipo}-${opcao.id}`;
        caixa.value = opcao.id;
        caixa.checked = selecionados.has(opcao.id);
        const rotulo = document.createElement("label");
        rotulo.className = "form-check-label";
        rotulo.htmlFor = caixa.id;
        rotulo.textContent = opcao.nome;
        if (!opcao.ativo) {
            // Inativo já associado: ícone e selo em âmbar; o texto do selo é o que o leitor de tela lê
            div.classList.add("vinculo-inativo");
            div.title = "Desativado no cadastro: continua associado, mas, se desmarcado, não aparece mais para seleção.";
            const icone = document.createElement("i");
            icone.className = "bi bi-exclamation-triangle-fill ms-2";
            icone.setAttribute("aria-hidden", "true");
            const selo = document.createElement("span");
            selo.className = "badge selo-inativo ms-1";
            selo.textContent = "Inativo";
            rotulo.append(icone, selo);
        }
        div.append(caixa, rotulo);
        lista.appendChild(div);
    }
    if (!lista.firstChild) {
        const vazio = document.createElement("p");
        vazio.className = "text-body-secondary small mb-0";
        vazio.textContent = "Nenhum item ativo cadastrado.";
        lista.appendChild(vazio);
    }
}

function abrirVinculos(atividade, botao) {
    atividadeNaJanela = { atividade, botao };
    document.getElementById("modal-vinculos-atividade").textContent = atividade.nome;
    const atual = vinculos.get(atividade.id);
    for (const { tipo } of TIPOS_VINCULO) preencherListaVinculos(tipo, atual[tipo]);
    modalVinculos.show();
}

// Aplicar só muda a tela; a gravação acontece no Salvar do nível
function aplicarVinculos() {
    const { atividade, botao } = atividadeNaJanela;
    const novo = {};
    for (const { tipo } of TIPOS_VINCULO) {
        const marcadas = document.querySelectorAll(`#modal-vinculos-${tipo} input:checked`);
        novo[tipo] = new Set([...marcadas].map((caixa) => Number(caixa.value)));
    }
    const atual = vinculos.get(atividade.id);
    const mudou = TIPOS_VINCULO.some(({ tipo }) =>
        novo[tipo].size !== atual[tipo].size || [...novo[tipo]].some((id) => !atual[tipo].has(id)));
    vinculos.set(atividade.id, novo);
    atualizarBotaoVinculos(botao, atividade.id);
    if (mudou) marcarAlterado(true);
    modalVinculos.hide();
}

function criarTabelaKpa(kpa) {
    const card = document.createElement("div");
    card.className = "card shadow-sm mb-3";
    const titulo = document.createElement("div");
    titulo.className = "card-header bg-white fw-semibold";
    titulo.textContent = `KPA ${kpa.numero} – ${kpa.nome}`;

    const tabela = document.createElement("table");
    tabela.className = "table table-hover align-middle mb-0";
    const thead = document.createElement("thead");
    const cabecalho = document.createElement("tr");
    const colunas = [
        ["Atividade", ""], ["Existência", "text-center"], ["Institucionalização", "text-center"],
        ["Instrumentos e papéis", "text-center"],
    ];
    for (const [texto, classe] of colunas) {
        const th = document.createElement("th");
        th.textContent = texto;
        th.className = classe;
        cabecalho.appendChild(th);
    }
    thead.appendChild(cabecalho);
    const tbody = document.createElement("tbody");
    for (const atividade of kpa.atividades) {
        const tr = document.createElement("tr");
        tr.append(criarCelula(atividade.nome));
        for (const campo of CAMPOS) tr.append(criarCelula(criarEscolha(atividade, campo), "text-center text-nowrap"));
        tr.append(criarCelula(criarBotaoVinculos(atividade), "text-center text-nowrap"));
        tbody.appendChild(tr);
    }
    tabela.append(thead, tbody);
    const rolagem = document.createElement("div");
    rolagem.className = "table-responsive";
    rolagem.appendChild(tabela);
    card.append(titulo, rolagem);
    return card;
}

function mostrarNivel(nivel) {
    const posterior = nivel.nivel_posterior_avaliado;
    opcoesNivel = posterior ? OPCOES.filter((opcao) => opcao.valor !== "") : OPCOES;
    avisoTravado.textContent = posterior
        ? `O ${posterior} já tem avaliações. Por isso, neste nível só é possível escolher Sim ou Não.`
        : "";
    avisoTravado.classList.toggle("d-none", !posterior);
    idsAtividades = [];
    vinculos = new Map();
    for (const elemento of nivel.elementos) {
        for (const kpa of elemento.kpas) {
            for (const a of kpa.atividades) {
                vinculos.set(a.id, { instrumentos: new Set(a.instrumentos), papeis: new Set(a.papeis) });
            }
        }
    }
    blocoElementos.replaceChildren();
    for (const elemento of nivel.elementos) {
        const titulo = document.createElement("h3");
        titulo.className = "h5 mt-4 mb-3";
        titulo.textContent = elemento.nome;
        blocoElementos.appendChild(titulo);
        for (const kpa of elemento.kpas) {
            idsAtividades.push(...kpa.atividades.map((a) => a.id));
            blocoElementos.appendChild(criarTabelaKpa(kpa));
        }
    }
    blocoElementos.firstElementChild?.classList.remove("mt-4");
    marcarAlterado(false);
    mostrar(formAvaliar);
}

function mensagemBloqueio(nivel) {
    const { nome, faltam } = nivel.pendente;
    const atividades = faltam === 1 ? "atividade" : "atividades";
    return `Para avaliar o ${nivel.nome}, é preciso concluir antes a avaliação do ${nome} ` +
        `(faltam ${faltam} ${atividades} com "Não avaliado").`;
}

async function carregarNivel() {
    esconder(avisoBloqueio);
    const nivel = niveis.find((n) => String(n.id) === selectNivel.value);
    if (!nivel) return esconder(formAvaliar);
    if (nivel.pendente) {
        avisoBloqueio.textContent = mensagemBloqueio(nivel);
        mostrar(avisoBloqueio);
        return esconder(formAvaliar);
    }
    // Instrumentos e papéis podem mudar nos cadastros: recarrega junto com o nível
    const [dadosNivel, opcoes] = await Promise.all([
        chamar(api.get(`/api/admin/avaliar/${selectAno.value}/niveis/${nivel.id}`)),
        chamar(api.get("/api/admin/avaliar/opcoes")),
    ]);
    opcoesVinculos = opcoes;
    mostrarNivel(dadosNivel);
}

// Níveis do ano escolhido que têm KPAs para avaliar, com a situação de cada um.
// manterNivel: depois de salvar, atualiza a situação sem trocar o nível escolhido.
async function carregarNiveis({ manterNivel = false } = {}) {
    const escolhido = selectNivel.value;
    avisoInativo.classList.toggle("d-none", selectAno.selectedOptions[0]?.dataset.ativo !== "false");
    niveis = selectAno.value ? await chamar(api.get(`/api/admin/avaliar/${selectAno.value}/niveis`)) : [];
    const vazio = new Option("Selecione o nível...", "");
    vazio.disabled = true;
    vazio.selected = true;
    selectNivel.replaceChildren(vazio, ...niveis.map((n) => new Option(n.concluido ? `${n.nome} ✓` : n.nome, n.id)));
    avisoVazio.classList.toggle("d-none", niveis.length > 0 || !selectAno.value);
    if (manterNivel) {
        selectNivel.value = escolhido;
        return;
    }
    esconder(avisoBloqueio);
    esconder(formAvaliar);
}

async function carregarAnos(selecionar) {
    const { anos, ano_atual: anoAtual, criar_ano_atual: criarAnoAtual } = await chamar(api.get("/api/admin/avaliar"));
    const vazio = new Option("Selecione...", "");
    vazio.disabled = true;
    vazio.selected = true;
    selectAno.replaceChildren(vazio, ...anos.map((a) => {
        const opcao = new Option(a.ativo ? a.ano : `${a.ano} (inativo)`, a.id);
        opcao.dataset.ativo = a.ativo;
        return opcao;
    }));
    if (selecionar) selectAno.value = selecionar;
    document.getElementById("avaliar-criar-ano-texto").textContent = `Avaliar ano ${anoAtual}`;
    blocoCriarAno.classList.toggle("d-none", !criarAnoAtual);
    await carregarNiveis();
}

async function criarAnoAtual() {
    if (!(await podeSair())) return;
    const texto = document.getElementById("avaliar-criar-ano-texto").textContent;
    const pergunta = `${texto}? Será criado o ano de referência com a estrutura do ano anterior `
        + "(níveis, elementos, KPAs e atividades essenciais). Esta ação só poderá ser desfeita pelo administrador.";
    if (!(await confirmar(pergunta, { botao: texto, classe: "btn-primary" }))) return;
    const ano = await chamar(api.post("/api/admin/avaliar/ano-atual"));
    sucesso(`Ano ${ano.ano} criado com a estrutura do ano anterior. Escolha o nível para avaliar.`);
    await carregarAnos(String(ano.id));
}

async function salvar() {
    const atividades = idsAtividades.map((id) => {
        const marcacao = { id_atividade: id };
        for (const { campo } of CAMPOS) {
            // Sem opção marcada só acontece se "Não avaliado" foi retirado; vai como null e o servidor recusa
            const marcado = formAvaliar.querySelector(`input[name="${campo}-${id}"]:checked`);
            marcacao[campo] = paraResposta(marcado ? marcado.value : "");
        }
        for (const { tipo } of TIPOS_VINCULO) marcacao[tipo] = [...vinculos.get(id)[tipo]];
        return marcacao;
    });
    const nivel = await chamar(api.put(`/api/admin/avaliar/${selectAno.value}/niveis/${selectNivel.value}`, { atividades }));
    mostrarNivel(nivel);
    // A situação dos níveis muda ao concluir (ou deixar de concluir) este: libera ou bloqueia os seguintes.
    await carregarNiveis({ manterNivel: true });
    const temProximo = niveis.findIndex((n) => n.id === nivel.id) < niveis.length - 1;
    let texto = `Avaliação do ${nivel.nome} gravada.`;
    if (nivel.concluido) texto += temProximo ? " Nível concluído: o próximo nível já pode ser avaliado." : " Nível concluído.";
    sucesso(texto);
}

// O select já mudou quando "change" dispara; se o usuário não quiser descartar, volta ao valor anterior.
function aoTrocar(select, carregar) {
    let anterior = select.value;
    select.addEventListener("focus", () => (anterior = select.value));
    select.addEventListener("change", async () => {
        if (!(await podeSair())) {
            select.value = anterior;
            return;
        }
        anterior = select.value;
        await carregar();
    });
}

export async function iniciarAvaliar() {
    formAvaliar.addEventListener("change", () => marcarAlterado(true));
    document.getElementById("modal-vinculos-ok").addEventListener("click", aplicarVinculos);
    formAvaliar.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        await salvar();
    });
    aoTrocar(selectAno, carregarNiveis);
    aoTrocar(selectNivel, carregarNivel);
    botaoCriarAno.addEventListener("click", criarAnoAtual);
    // Fechar ou recarregar a página com marcações não salvas
    window.addEventListener("beforeunload", (evento) => {
        if (alterado) evento.preventDefault();
    });
    await carregarAnos();
}
