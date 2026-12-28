"""Exporta o banco SQLite da versão anterior (FastAPI) para uma planilha .xlsx no formato do banco em Google Sheets.

    pip install openpyxl
    python ferramentas/exportar_planilha.py iacmCgmRio.db iacmCgmRio.xlsx

Depois: envie o .xlsx ao Google Drive, abra com o Planilhas Google e use Arquivo > Salvar como Planilhas Google.
A planilha convertida é o banco de dados; execute instalar() no projeto da área administrativa (veja o README).

Ficam de fora as tabelas que deixaram de existir: perfis (virou constante no código), tokens_login e sessoes
(o login passou a ser a conta Google).
"""
import sqlite3
import sys

from openpyxl import Workbook

# Mesmas abas e colunas de TABELAS (apps-script/servidor/comum/Banco.js)
TABELAS = {
    "usuarios": ["id", "usuario", "email", "data_cadastro", "ultimo_acesso", "perfis"],
    "instrumentos_referenciais": ["id", "nome", "ativo"],
    "papeis_trabalho": ["id", "nome", "ativo"],
    "ano_referencia": ["id", "ano", "ativo"],
    "ano_nivel": ["id", "id_ano_referencia", "nome", "ordem", "ativo", "meta_existencia", "meta_institucionalizacao"],
    "ano_elemento": ["id", "id_ano_referencia", "nome", "ordem", "ativo"],
    "kpas": ["id", "numero", "id_ano_nivel", "id_ano_elemento", "nome", "ativo"],
    "atividades_essenciais": ["id", "id_kpa", "nome", "ativo"],
    "avaliacoes_ae": [
        "id", "id_atividades", "id_ano_referencia", "existencia", "institucionalizacao", "data_atualizacao", "usuario_id",
    ],
    "avaliacao_ae_instrumentos": ["id", "id_avaliacao_ae", "id_instrumento"],
    "avaliacao_ae_papeis": ["id", "id_avaliacao_ae", "id_papel_trabalho"],
}

# Colunas da planilha que vêm de outra coluna no SQLite (lá o usuário tinha um perfil só)
ORIGEM = {("usuarios", "perfis"): "CAST(id_perfil AS TEXT)"}


def exportar(banco: str, destino: str) -> None:
    conn = sqlite3.connect(banco)
    planilha = Workbook()
    planilha.remove(planilha.active)
    for tabela, colunas in TABELAS.items():
        aba = planilha.create_sheet(tabela)
        aba.append(colunas)
        selecao = ", ".join(ORIGEM.get((tabela, c), c) for c in colunas)
        linhas = conn.execute(f"SELECT {selecao} FROM {tabela} ORDER BY id").fetchall()
        for linha in linhas:
            aba.append(linha)
        # Texto como texto: sem isso o Sheets converteria números de KPA como "2.10" em 2,1
        for celulas in aba.iter_rows(min_row=2):
            for celula in celulas:
                if isinstance(celula.value, str):
                    celula.number_format = "@"
        print(f"{tabela}: {len(linhas)} registros")
    planilha.create_sheet("_controle").append(["versao", 1])
    planilha.save(destino)
    conn.close()
    print(f"Planilha gravada em {destino}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    exportar(sys.argv[1], sys.argv[2])
