# Dashboard-IA-CM | iacmCgmRio | Auditoria Geral | CGM-Rio

Sistema no ecossistema Google: banco de dados no Google Sheets, backend no Google Apps Script e frontend em
HTML/CSS/JavaScript com Bootstrap 5 e Chart.js. Sem servidor próprio nem custo de hospedagem.

**Aviso Legal / Disclaimer**

- O programa é licenciado sob a GNU Affero General Public License versão 3 ou posterior (GNU AGPL v3+) e fornecido “como está”, sem qualquer garantia de qualidade, funcionalidade, disponibilidade, segurança ou compatibilidade;
- O uso do programa é por conta e risco do usuário, que assume toda a responsabilidade pelos resultados e consequências do uso do software, isentando o desenvolvedor e outros contribuidores de qualquer responsabilidade legal ou moral;
- O usuário deve respeitar os direitos e deveres que a licença GNU AGPL v3+ lhe confere, bem como os direitos autorais e a privacidade de terceiros;
- O usuário deve zelar pela segurança das informações geradas pelo programa que pode violar direitos autorais, perder dados, gerar resultados imprecisos ou ainda invadir a privacidade de terceiros;
- O usuário não deve utilizar o programa para fins ilícitos ou prejudiciais;
- O usuário do programa está sujeito às leis e normas internacionais que versam sobre a proteção aos dados pessoais e, se for brasileiro ou estiver em território brasileiro, está sujeito à legislação brasileira, especialmente à Lei Geral de Proteção de Dados Pessoais (LGPD), Lei nº 13.709, de 14 de agosto de 2018, que dispõe sobre o tratamento de dados pessoais, inclusive nos meios digitais, por pessoa natural ou por pessoa jurídica de direito público ou privado, com o objetivo de proteger os direitos fundamentais de liberdade e de privacidade e o livre desenvolvimento da personalidade da pessoa natural;
- Ao utilizar o iacmCgmRio, o usuário concorda em respeitar os princípios, os direitos e as obrigações previstos nas leis e normas internacionais que versam sobre a proteção aos dados pessoais e na LGPD, bem como as normas e as orientações da Autoridade Nacional de Proteção de Dados (ANPD), órgão responsável no Brasil por fiscalizar e aplicar sanções pelo descumprimento da lei;
- O usuário do iacmCgmRio deve estar ciente das disposições das leis e normas que versam sobre a proteção aos dados pessoais no seu país e, no caso do Brasil, ciente da LGPD e das responsabilidades que ela impõe aos agentes de tratamento de dados pessoais, como o controlador, o operador e o encarregado. O usuário do programa deve obter o consentimento livre, informado e inequívoco do titular dos dados pessoais, sempre que necessário, para realizar o tratamento dos dados, respeitando a finalidade, a adequação, a necessidade, a transparência e a segurança dos dados;
- O usuário brasileiro do iacmCgmRio deve comunicar à ANPD e ao titular dos dados pessoais qualquer incidente de segurança que possa acarretar risco ou dano relevante aos titulares, bem como adotar medidas para mitigar os efeitos do incidente;
- O usuário de fora do território brasileiro, e que não mantenha relações com o Brasil, deve comunicar ao órgão governamental do seu país, responsável em receber informações sobre incidentes com dados pessoais, e ao titular dos dados pessoais, qualquer incidente de segurança que possa acarretar risco ou dano relevante aos titulares, bem como adotar medidas para mitigar os efeitos do incidente; e
- Por fim, o usuário do programa deve estar atento às sanções administrativas previstas nas leis e normas do seu país e, em se tratando do Brasil, deve estar atento às sanções administrativas previstas na LGPD, que podem variar desde advertências até multas de até 2% do faturamento anual da organização* no Brasil, limitado a R$ 50 milhões por infração.

**Nota:** Entende-se por organização qualquer pessoa jurídica de direito público ou privado que realize o tratamento de dados pessoais no Brasil, independentemente do país onde esteja localizada a sede ou o estabelecimento responsável pelo tratamento.

## Licença

Copyright (C) 2026 AUDSIS-ADG-SUBAC-Controladoria Geral do Município | Prefeitura da Cidade do Rio de Janeiro

Licenciado sob a GNU Affero General Public License versão 3 ou posterior (GNU AGPL v3+). O texto integral está em [LICENSE](LICENSE); as licenças das bibliotecas, do banco de dados e do conteúdo de terceiros estão em [README_licenses.md](README_licenses.md).

---

## Arquitetura

Tudo roda no Google Workspace da organização, sem servidor nem custo de hospedagem:

| Parte | Tecnologia |
|-------|------------|
| Banco de dados | **Google Sheets**: uma planilha, uma aba por tabela |
| Backend | **Google Apps Script**, em dois projetos: painel público e área administrativa |
| Frontend | HTML, CSS e JavaScript (módulos ES), **Bootstrap 5** e **Chart.js** (via CDN) |
| Login | Conta Google da organização (não há senha, token nem sessão próprios) |

```
qualquer pessoa (sem login) ──▶ Apps Script "painel público"  ── só leitura ──────┐
                                (implantação: Qualquer pessoa)                    ▼
                                                                         Google Sheets (abas)
conta Google da organização ──▶ Apps Script "administração"   ── leitura e gravação ▲
                                (implantação: só o domínio)  ─────────────────────┘
```

- Os dois projetos executam como o **dono do script** (uma conta institucional): a planilha não precisa ser
  compartilhada com os usuários nem com o público.
- O painel público pede só o escopo `spreadsheets.readonly`: mesmo que alguém tente, ele não consegue gravar.
- A área administrativa fica restrita ao domínio da organização: o Google faz o login e o sistema confere se o
  e-mail está na aba `usuarios`. Quem não está cadastrado vê "Acesso não autorizado".
- O navegador não faz requisições HTTP ao Apps Script: o `api.js` do frontend chama `google.script.run.api(...)`
  com as mesmas URLs `/api/...` da versão anterior, e o `Roteador.js` encaminha para a rota certa.

### Banco em Google Sheets

- Cada aba tem o nome da tabela e, na primeira linha, o nome das colunas (definidas em `TABELAS`, no
  `Banco.js`). Booleanos ficam como 0/1 e datas em epoch (segundos), como no SQLite da versão anterior.
- A cada requisição o servidor lê as abas de que precisa, trabalha em memória e grava as abas alteradas no fim.
  Se algo falhar no meio, nada é gravado. As gravações usam o `LockService`: duas pessoas salvando ao mesmo
  tempo esperam a vez, sem misturar dados.
- O Sheets não tem chave estrangeira nem UNIQUE: essas regras (não excluir o que está em uso, ano repetido,
  e-mail repetido) ficam nos repositórios e nas rotas.
- A aba `_controle` guarda a versão dos dados, que muda a cada gravação. O painel público guarda as respostas
  no cache até a versão mudar ou por no máximo 10 minutos.
- A planilha pode ser consultada e corrigida à mão por quem tem acesso a ela, mas com cuidado: não renomeie
  abas nem colunas e não repita ids. Alterações feitas à mão aparecem no painel em até 10 minutos.
- O histórico de versões da planilha (Arquivo > Histórico de versões) serve de backup.

## Estrutura

```
apps-script/
  build.mjs                # monta os dois projetos em dist/ (e envia ao Google com --push)
  package.json             # esbuild (junta os módulos JS) e clasp (envia ao Apps Script)
  config.exemplo.json      # modelo do config.json: ID da planilha e dos dois projetos
  manifestos/              # appsscript.json de cada projeto (escopos e tipo de acesso)
  servidor/
    comum/                 # usado pelos dois projetos
      Util.js              # ErroHttp, agora(), anoAtual(), ordenação
      Banco.js             # leitura e gravação das abas (TABELAS = colunas de cada tabela)
      Roteador.js          # api(metodo, url, corpo) -> rota; trava de gravação; respostas em JSON
    repositorios/          # regras de acesso aos dados, um arquivo por assunto
      Anos.js  Estrutura.js (níveis, elementos, KPAs, atividades)  AvaliacoesAtividades.js  Cadastros.js
    servicos/
      Painel.js            # painel público: situação das KPAs, nível atual e em implementação, metas
    publico/
      Publico.js           # doGet do painel e rotas /api/publico/* (com cache)
    admin/
      Admin.js             # doGet da área administrativa, instalar() e cadastrarUsuario()
      Permissoes.js        # perfis (Administrador, Auditoria), permissões e usuário logado
      Validacao.js         # validação dos dados recebidos
      RotasAdmin.js        # rotas /api/auth/sessao e /api/admin/*
frontend/                  # fontes das páginas; o build embute CSS, JS e imagens num HTML só
  index.html               # painel público
  admin.html               # área administrativa
  css/  img/
  js/
    comum/api.js           # chamada ao servidor (google.script.run)
    comum/ui.js            # utilitários de interface
    publico/painel.js      # painel IA-CM por ano;  publico/roscas.js: gráficos (Chart.js)
    admin/main.js          # entrada da área administrativa; demais telas em js/admin/*.js
ferramentas/
  exportar_planilha.py     # converte o banco SQLite da versão anterior em .xlsx para o Google Sheets
```

O projeto do painel público leva `comum`, `repositorios`, `servicos` e `publico`; o da área administrativa leva
`comum`, `repositorios` e `admin`. No Apps Script todos os arquivos de um projeto compartilham o escopo global,
por isso nenhum arquivo executa código de outro ao ser carregado (só dentro de funções).

### Para adicionar um novo cadastro

1. Aba e colunas em `TABELAS` (`servidor/comum/Banco.js`) e em `ferramentas/exportar_planilha.py`; execute
   `instalar()` para criar a aba.
2. Repositório em `servidor/repositorios/` (exclusão recusada quando algo ainda depende do registro).
3. Rotas em `servidor/admin/RotasAdmin.js`, com a validação dos dados (`Validacao.js`) e a `permissao`;
   defina quem pode usá-lo em `servidor/admin/Permissoes.js`.
4. No frontend: seção em `admin.html`, item no menu lateral, nome em `SECOES` de `js/admin/menu.js`,
   módulo `js/admin/<nome>.js` e chamada em `js/admin/main.js` (use `pode(...)` para esconder o que o perfil não acessa).

## Instalação

Faça tudo com uma **conta institucional** (ex.: a conta da AUDSIS), não pessoal: os dois projetos executam como
o dono, e o sistema para se a conta do dono for desativada. Se possível, guarde a planilha e os projetos num
**drive compartilhado** da unidade.

### 1. Planilha (banco de dados)

**Trazendo os dados da versão anterior (SQLite):**

```powershell
pip install openpyxl
python ferramentas/exportar_planilha.py iacmCgmRio.db iacmCgmRio.xlsx
```

Envie o `iacmCgmRio.xlsx` ao Google Drive, abra com o Planilhas Google e use **Arquivo > Salvar como Planilhas
Google**. **Começando do zero:** crie uma planilha em branco.

Anote o ID da planilha (o trecho entre `/d/` e `/edit` no endereço). Não compartilhe a planilha com o público.

### 2. Ferramentas (uma vez por computador)

Requer Node.js 20 ou mais recente.

```powershell
cd apps-script
npm install
npx clasp login
```

Antes do `clasp login`, ative a "API do Google Apps Script" em https://script.google.com/home/usersettings.

### 3. Projetos do Apps Script

1. Em https://script.google.com crie dois projetos em branco, por exemplo "IA-CM - Painel público" e
   "IA-CM - Administração". Em cada um, **Configurações do projeto > IDs > ID do script**.
2. Copie `apps-script/config.exemplo.json` para `apps-script/config.json` e preencha `planilhaId` e os dois
   `scriptId` (o `config.json` não vai para o Git).
3. Envie o código: `npm run push` (dentro de `apps-script`).
4. No projeto **Administração**, abra o arquivo `admin/Admin.gs`, escolha a função **instalar** e clique em
   **Executar** (autorize o acesso à planilha). Ela cria as abas que faltam, formata as colunas e, se não houver
   usuários, cadastra você como Administrador. Pode ser executada de novo sem perder nada.

### 4. Implantação (publicar)

Em cada projeto: **Implantar > Nova implantação > Tipo: App da Web**.

| Projeto | Executar como | Quem pode acessar |
|---------|---------------|-------------------|
| Painel público | Eu (conta institucional) | **Qualquer pessoa** |
| Administração | Eu (conta institucional) | **Qualquer pessoa em \<domínio da organização\>** |

Cada implantação gera um endereço `https://script.google.com/macros/s/.../exec`. Para atualizar o sistema depois
de mudanças no código sem trocar esses endereços, anote o **ID da implantação** (Implantar > Gerenciar
implantações) em `deploymentId` no `config.json` e use `npm run deploy`.

### 5. Endereço próprio (domínio)

O Apps Script não aceita domínio próprio diretamente. Opções, sem custo:

- **Incorporar no site da Controladoria**: o painel público permite ser incorporado (`ALLOWALL`), então basta uma
  página no portal com `<iframe src="https://script.google.com/macros/s/.../exec" style="width:100%;height:100vh;border:0"></iframe>`.
- **Google Sites**: crie um site, use **Inserir > Incorporar > Por URL** com o endereço do painel e associe um
  domínio próprio pelo console do Google Workspace (exige acesso ao DNS do domínio).
- **Link curto/redirecionamento** no DNS ou no portal apontando para o endereço do painel.

### Usuários

Na área administrativa, tela **Usuários** (perfil Administrador). Também é possível cadastrar pelo editor do
projeto Administração: ajuste os valores em `cadastrarUsuario()` (`admin/Admin.gs`) e execute. O e-mail precisa
ser de uma conta Google da organização, a mesma usada para entrar.

## Painel público

`index.html` mostra, para o ano escolhido (anos de `ano_referencia`), a matriz IA-CM e os indicadores
(regras em `apps-script/servidor/servicos/Painel.js`). Cor de cada KPA, conforme as respostas das suas atividades:

| Cor      | Situação               | Regra |
|----------|------------------------|-------|
| Verde    | Institucionalizado     | todas com existência e institucionalização Sim |
| Amarelo  | Não institucionalizado | todas com existência Sim e alguma institucionalização Não |
| Vermelho | Não existe             | alguma atividade com existência Não |
| Azul     | Não avaliado           | nenhuma existência Não, mas alguma resposta ainda em branco |

- O primeiro nível (Nível 1 – Inicial) não tem KPAs: aparece com texto fixo e conta sempre como alcançado.
- **Nível atual**: último nível, a partir do primeiro e sem saltos, com todas as KPAs institucionalizadas.
- **Nível em implementação**: o seguinte ao atual. Se o atual for o último, some o cartão de implementação.
- Cada KPA da matriz mostra o percentual das suas atividades com Sim em existência e em institucionalização.
- **Evolução Meta x Realizado** (existência e institucionalização): do ano atual até o último ano com meta,
  a meta do nível em implementação em cada ano e o percentual de atividades com Sim nesse nível. Anos futuros
  usam o nível em implementação hoje e ainda não têm realizado. Não dependem do ano escolhido.
- **Dados atualizados em**: a data mais recente de `avaliacoes_ae.data_atualizacao` no ano.

## Ano de referência

Cada ano de referência (`ano_referencia`) tem a sua própria estrutura: níveis (`ano_nivel`, com nome, ordem,
ativo e as metas de existência e institucionalização do nível no ano), elementos (`ano_elemento`), KPAs (cada uma
em um nível e um elemento do mesmo ano) e atividades essenciais. Tudo é mantido na tela Ano de referência, uma aba
para cada parte. Níveis, elementos, KPAs e atividades inativos ficam fora da avaliação e do painel.

- **Novo ano**: copia a estrutura de um ano já cadastrado; as metas dos níveis ficam em branco, para o
  administrador preencher, e as avaliações não são copiadas. Também é possível criar o ano vazio. Ano futuro é
  permitido; ano repetido é recusado.
- **Desativar ano**: o ano sai só da área pública; continua na tela Ano de referência e na tela Avaliação
  (coluna `ano_referencia.ativo`).
- O painel público só oferece anos ativos, do ano atual para trás.
- **Excluir ano**: remove o ano e a sua estrutura. É recusado se o ano já tem atividades avaliadas.

## Perfis e permissões

A aba `usuarios` tem a coluna `perfis` (constante `PERFIS`): **1 = Administrador**, **2 = Auditoria**.
Um usuário pode ter os dois perfis: a coluna guarda os ids separados por vírgula (`1,2`) e, na tela Usuários,
basta marcar os dois. Quem tem mais de um perfil escolhe com qual entrar ao abrir a área administrativa e pode
trocar depois pelo menu do usuário (**Trocar perfil**). A escolha só organiza o menu: o servidor aceita tudo o
que os perfis do usuário permitem. Um administrador não pode tirar o perfil Administrador de si mesmo.
Planilhas antigas, com a coluna `id_perfil`, continuam funcionando: a coluna é renomeada para `perfis` na
primeira gravação (ou ao executar `instalar()`).
As permissões de cada perfil ficam em `apps-script/servidor/admin/Permissoes.js` e são conferidas no servidor
(o frontend apenas esconde o que o perfil não pode usar).

| Recurso   | Administrador | Auditoria         |
|-----------|---------------|-------------------|
| Ano de referência (níveis e metas, elementos, KPAs e atividades essenciais) | consulta e altera | sem acesso |
| Instrumentos referenciais | consulta e altera | sem acesso |
| Papéis de trabalho | consulta e altera | sem acesso |
| Usuários  | consulta, cadastra, altera nome e perfis, exclui | sem acesso |
| Avaliação (atividades por KPA) | sem acesso | consulta e grava |

Na tela Avaliação aparecem o ano atual e todos os anteriores, ativos ou não (ano futuro não). Se o ano atual ainda não estiver cadastrado, aparece o
botão **Avaliar ano {ano}**, que cria o ano copiando a estrutura do ano mais recente (como em Novo ano, sem as
metas). Um nível só pode ser avaliado depois que todos os níveis anteriores da avaliação estiverem
concluídos, isto é, com todas as atividades marcadas Sim ou Não em existência e em institucionalização
(nenhuma "Não avaliado"). Depois que um nível posterior tem alguma resposta, os níveis anteriores deixam de
oferecer "Não avaliado" (só Sim ou Não). As regras são conferidas no servidor (`apps-script/servidor/admin/RotasAdmin.js`).
Cada atividade pode ser associada a 0 ou mais instrumentos referenciais e 0 ou mais papéis de trabalho
(abas `avaliacao_ae_instrumentos` e `avaliacao_ae_papeis`, ligadas à resposta em `avaliacoes_ae`), gravados com o nível.
Um instrumento ou papel já associado não pode ser excluído, só desativado.

## Acesso e segurança

- **Login**: feito pelo Google. A implantação da área administrativa só aceita contas do domínio da organização;
  o sistema confere o e-mail na aba `usuarios` em cada chamada e registra o último acesso ao abrir a página.
  Para tirar o acesso de alguém, exclua o usuário: vale na chamada seguinte.
- **Permissões**: conferidas no servidor em toda rota (`servidor/admin/Permissoes.js`); o frontend só esconde o
  que o perfil não usa.
- **Planilha**: fica com a conta institucional e não é compartilhada; os scripts a acessam como o dono.
- **Painel público**: só leitura (escopo `spreadsheets.readonly`) e só mostra anos ativos até o ano atual.
- Textos que começam com `=` são gravados como texto, nunca como fórmula.

## Limites do Google Apps Script

Cada chamada leva em torno de 1 a 3 segundos (leitura da planilha), menos no painel público com cache. Há cotas
diárias e de execuções simultâneas (cerca de 30) por conta, folgadas para o volume deste sistema.
