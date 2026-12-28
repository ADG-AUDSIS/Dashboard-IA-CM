/**
 * Banco de dados em Google Sheets: uma aba por tabela, com o nome das colunas na primeira linha.
 *
 * Cada execução lê uma aba só quando precisa dela e guarda as linhas em memória. As alterações também ficam em
 * memória e só vão para a planilha em Banco.gravar(), no fim da requisição: se a requisição falhar no meio, nada é
 * gravado (faz o papel do rollback). Quem grava segura o LockService (ver Roteador.js), então duas gravações nunca
 * se misturam.
 *
 * A planilha não tem chave estrangeira nem UNIQUE: essas regras ficam nos repositórios e nas rotas.
 * Booleanos são gravados como 0/1 e datas em epoch (segundos), como no banco SQLite da versão anterior.
 */

// Colunas de cada tabela e o tipo: int, real ou text. A primeira coluna é sempre o id.
const TABELAS = {
    usuarios: { id: "int", usuario: "text", email: "text", data_cadastro: "int", ultimo_acesso: "int", perfis: "text" },
    instrumentos_referenciais: { id: "int", nome: "text", ativo: "int" },
    papeis_trabalho: { id: "int", nome: "text", ativo: "int" },
    ano_referencia: { id: "int", ano: "int", ativo: "int" },
    ano_nivel: {
        id: "int", id_ano_referencia: "int", nome: "text", ordem: "int", ativo: "int",
        meta_existencia: "real", meta_institucionalizacao: "real",
    },
    ano_elemento: { id: "int", id_ano_referencia: "int", nome: "text", ordem: "int", ativo: "int" },
    kpas: { id: "int", numero: "text", id_ano_nivel: "int", id_ano_elemento: "int", nome: "text", ativo: "int" },
    atividades_essenciais: { id: "int", id_kpa: "int", nome: "text", ativo: "int" },
    avaliacoes_ae: {
        id: "int", id_atividades: "int", id_ano_referencia: "int", existencia: "int", institucionalizacao: "int",
        data_atualizacao: "int", usuario_id: "int",
    },
    avaliacao_ae_instrumentos: { id: "int", id_avaliacao_ae: "int", id_instrumento: "int" },
    avaliacao_ae_papeis: { id: "int", id_avaliacao_ae: "int", id_papel_trabalho: "int" },
};

// Colunas renomeadas: enquanto a aba tiver o nome antigo, lê dele; a próxima gravação já escreve o nome novo
const COLUNAS_ANTIGAS = { usuarios: { perfis: "id_perfil" } };

// Aba de controle: B1 guarda a versão dos dados, que muda a cada gravação (o painel público usa no cache)
const ABA_CONTROLE = "_controle";

// Formato das células por tipo; texto como "Texto simples" para o Sheets não converter "2.10" em 2.1
const FORMATOS = { int: "0", real: "0.##########", text: "@" };

const Banco = (() => {
    let planilha = null;
    const carregadas = {};  // tabela -> { linhas, alterada, linhasNaAba }

    function abrir() {
        if (!planilha) planilha = SpreadsheetApp.openById(CONFIG.PLANILHA_ID);
        return planilha;
    }

    function aba(nome) {
        const encontrada = abrir().getSheetByName(nome);
        if (!encontrada) throw new Error(`A aba "${nome}" não existe na planilha. Execute instalar() no projeto da área administrativa.`);
        return encontrada;
    }

    function deCelula(valor, tipo) {
        if (valor === "" || valor === null) return tipo === "text" ? "" : null;
        if (tipo === "text") {
            const texto = String(valor);
            return texto.startsWith("'=") ? texto.slice(1) : texto;
        }
        return Number(valor);
    }

    function paraCelula(valor, tipo) {
        if (valor === null || valor === undefined) return "";
        if (tipo === "text") {
            // Texto começando com "=" viraria fórmula
            const texto = String(valor);
            return texto.startsWith("=") ? `'${texto}` : texto;
        }
        return typeof valor === "boolean" ? Number(valor) : valor;
    }

    function carregar(tabela) {
        if (carregadas[tabela]) return carregadas[tabela];
        const colunas = TABELAS[tabela];
        const valores = aba(tabela).getDataRange().getValues();
        const cabecalho = (valores.shift() ?? []).map(String);
        if (cabecalho.every((c) => c === "")) {
            // Aba recém-criada, ainda sem cabeçalho
            carregadas[tabela] = { linhas: [], alterada: false, linhasNaAba: valores.length };
            return carregadas[tabela];
        }
        const posicao = {};
        for (const coluna of Object.keys(colunas)) {
            posicao[coluna] = cabecalho.indexOf(coluna);
            if (posicao[coluna] < 0 && COLUNAS_ANTIGAS[tabela]?.[coluna]) {
                posicao[coluna] = cabecalho.indexOf(COLUNAS_ANTIGAS[tabela][coluna]);
            }
            if (posicao[coluna] < 0) throw new Error(`A aba "${tabela}" não tem a coluna "${coluna}".`);
        }
        const linhas = valores
            .filter((v) => v[posicao.id] !== "")
            .map((v) => {
                const linha = {};
                for (const [coluna, tipo] of Object.entries(colunas)) linha[coluna] = deCelula(v[posicao[coluna]], tipo);
                return linha;
            });
        carregadas[tabela] = { linhas, alterada: false, linhasNaAba: valores.length };
        return carregadas[tabela];
    }

    function gravarTabela(tabela, dados) {
        const colunas = Object.keys(TABELAS[tabela]);
        const tipos = Object.values(TABELAS[tabela]);
        const destino = aba(tabela);
        const valores = [colunas, ...dados.linhas.map((l) => colunas.map((c, i) => paraCelula(l[c], tipos[i])))];
        const formatos = [colunas.map(() => "@"), ...dados.linhas.map(() => tipos.map((t) => FORMATOS[t]))];
        if (destino.getMaxRows() < valores.length) {
            destino.insertRowsAfter(destino.getMaxRows(), valores.length - destino.getMaxRows());
        }
        if (destino.getMaxColumns() < colunas.length) {
            destino.insertColumnsAfter(destino.getMaxColumns(), colunas.length - destino.getMaxColumns());
        }
        const faixa = destino.getRange(1, 1, valores.length, colunas.length);
        faixa.setNumberFormats(formatos);
        faixa.setValues(valores);
        // Linhas que sobraram de uma versão maior da tabela (exclusões)
        const sobra = dados.linhasNaAba - dados.linhas.length;
        if (sobra > 0) destino.getRange(valores.length + 1, 1, sobra, colunas.length).clearContent();
        dados.linhasNaAba = dados.linhas.length;
        dados.alterada = false;
    }

    function controle() {
        let encontrada = abrir().getSheetByName(ABA_CONTROLE);
        if (!encontrada) {
            encontrada = abrir().insertSheet(ABA_CONTROLE);
            encontrada.getRange("A1:B1").setValues([["versao", 1]]);
        }
        return encontrada;
    }

    return {
        /** Todas as linhas da tabela. Não altere os objetos devolvidos: use atualizar(). */
        todos(tabela) {
            return carregar(tabela).linhas;
        },

        onde(tabela, filtro) {
            return carregar(tabela).linhas.filter(filtro);
        },

        buscar(tabela, id) {
            return carregar(tabela).linhas.find((l) => l.id === id) ?? null;
        },

        /** Insere e devolve o id (o maior id da tabela + 1, como o AUTOINCREMENT). */
        inserir(tabela, registro) {
            const dados = carregar(tabela);
            const id = dados.linhas.reduce((maior, l) => Math.max(maior, l.id), 0) + 1;
            const linha = { id };
            for (const coluna of Object.keys(TABELAS[tabela])) {
                if (coluna !== "id") linha[coluna] = registro[coluna] ?? null;
            }
            dados.linhas.push(linha);
            dados.alterada = true;
            return id;
        },

        /** Altera os campos informados; devolve false se o id não existe. */
        atualizar(tabela, id, campos) {
            const dados = carregar(tabela);
            const linha = dados.linhas.find((l) => l.id === id);
            if (!linha) return false;
            Object.assign(linha, campos);
            dados.alterada = true;
            return true;
        },

        /** Exclui as linhas que atendem ao filtro; devolve quantas foram excluídas. */
        excluir(tabela, filtro) {
            const dados = carregar(tabela);
            const antes = dados.linhas.length;
            dados.linhas = dados.linhas.filter((l) => !filtro(l));
            if (dados.linhas.length !== antes) dados.alterada = true;
            return antes - dados.linhas.length;
        },

        /** Grava na planilha as tabelas alteradas e muda a versão dos dados. Só chame segurando o LockService. */
        gravar() {
            const alteradas = Object.entries(carregadas).filter(([, dados]) => dados.alterada);
            if (alteradas.length === 0) return;
            for (const [tabela, dados] of alteradas) gravarTabela(tabela, dados);
            const celula = controle().getRange("B1");
            celula.setValue(Number(celula.getValue() || 0) + 1);
            SpreadsheetApp.flush();
        },

        /** Versão dos dados: muda a cada gravação feita pelo sistema. */
        versao() {
            return String(controle().getRange("B1").getValue());
        },

        /** Cria as abas que faltam, com o cabeçalho, e formata as colunas (usado por instalar()). */
        prepararAbas() {
            const criadas = [];
            for (const tabela of Object.keys(TABELAS)) {
                if (!abrir().getSheetByName(tabela)) {
                    abrir().insertSheet(tabela);
                    criadas.push(tabela);
                }
                const destino = aba(tabela);
                const dados = carregar(tabela);
                dados.alterada = true;
                gravarTabela(tabela, dados);  // regrava com as colunas na ordem e os formatos certos
                destino.setFrozenRows(1);
                destino.getRange(1, 1, 1, Object.keys(TABELAS[tabela]).length).setFontWeight("bold");
            }
            controle();
            SpreadsheetApp.flush();
            return criadas;
        },
    };
})();
