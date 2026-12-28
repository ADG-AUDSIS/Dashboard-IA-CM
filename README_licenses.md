# iacmCgmRio - IA-CM Auditoria Interna CGM Rio | Data: 16/12/2026

## 1. Sobre o iacmCgmRio

O iacmCgmRio é um sistema web para registrar e acompanhar a avaliação da Auditoria Interna da Controladoria Geral do Município do Rio de Janeiro segundo o Modelo de Capacidade de Auditoria Interna para o setor público (IA-CM), com área administrativa para cadastro e avaliação e painel público com a situação de cada ano de referência.

## 2. Aviso Legal / Disclaimer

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

## 3. Licença do iacmCgmRio

Copyright (C) 2026 AUDSIS-ADG-SUBAC-Controladoria Geral do Município | Prefeitura da Cidade do Rio de Janeiro

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.

O texto integral da licença está no arquivo [LICENSE](LICENSE).

## 4. Plataforma e ferramentas

### 4.1. Plataforma Google (serviços, não incorporados ao código do iacmCgmRio)

- Google Apps Script - plataforma de execução de JavaScript do Google, onde roda o servidor do sistema (painel público e área administrativa) com os serviços SpreadsheetApp, HtmlService, LockService, CacheService, Session e Utilities. O uso está sujeito aos termos do Google Workspace contratado pela organização. Veja em: https://developers.google.com/apps-script.
- Google Sheets (Planilhas Google) - banco de dados do sistema, uma aba por tabela. O uso está sujeito aos termos do Google Workspace contratado pela organização. Veja em: https://workspace.google.com/products/sheets/.

### 4.2. Ferramentas de desenvolvimento (Node.js, não publicadas com o sistema)

- esbuild 0.25.0 - empacotador de JavaScript usado no build para juntar os módulos ES do frontend em um único script por página. Ele está licenciado sob a MIT License. Veja em: https://github.com/evanw/esbuild.
- @google/clasp 2.4.2 - ferramenta de linha de comando do Google para enviar e implantar projetos do Apps Script. Ela está licenciada sob a Apache License 2.0. Veja em: https://github.com/google/clasp.

### 4.3. Ferramenta de migração (Python)

- openpyxl - biblioteca para leitura e gravação de arquivos Excel (.xlsx), usada em ferramentas/exportar_planilha.py para exportar o banco SQLite da versão anterior. Ela está licenciada sob a MIT License. Veja em: https://openpyxl.readthedocs.io/.
- sqlite3 e sys - módulos da biblioteca padrão do Python usados na mesma ferramenta. Eles estão licenciados sob a Python Software Foundation License. Veja em: https://docs.python.org/3/license.html.

## 5. Frontend (bibliotecas carregadas via CDN jsDelivr)

- Bootstrap 5.3.3 - framework de CSS e JavaScript para construção de interfaces responsivas, usado em todas as páginas do sistema. Ele está licenciado sob a MIT License. Veja em: https://getbootstrap.com/ e https://github.com/twbs/bootstrap/blob/main/LICENSE.
- Bootstrap Icons 1.11.3 - biblioteca de ícones em SVG e fonte para uso com o Bootstrap. Ela está licenciada sob a MIT License. Veja em: https://icons.getbootstrap.com/ e https://github.com/twbs/icons/blob/main/LICENSE.
- Chart.js 4.4.1 - biblioteca JavaScript de gráficos em HTML5 Canvas, usada nos indicadores do painel público. Ela está licenciada sob a MIT License. Veja em: https://www.chartjs.org/ e https://github.com/chartjs/Chart.js/blob/master/LICENSE.md.

## 6. Banco de dados

- Google Sheets - os dados ficam em uma planilha do Google Drive da organização (ver item 4.1).
- SQLite - formato do banco da versão anterior, lido apenas pela ferramenta de migração (ferramentas/exportar_planilha.py). O SQLite é de domínio público. Veja em: https://www.sqlite.org/copyright.html.

## 7. Conteúdo de terceiros e marcas

- IA-CM - O Modelo de Capacidade de Auditoria Interna para o setor público (Internal Audit Capability Model for the Public Sector - IA-CM) foi desenvolvido pelo Instituto dos Auditores Internos (The Institute of Internal Auditors - IIA), com apoio do Banco Mundial, e é de titularidade do IIA. Os textos do modelo (níveis, elementos, KPAs e atividades essenciais) utilizados no sistema são tradução e adaptação do texto de referência, com a devida citação da fonte, e **não** estão abrangidos pela licença GNU AGPL v3+, que se aplica apenas ao código-fonte do iacmCgmRio. Veja em: https://www.theiia.org/.
- Marcas e logotipos - Os logotipos da Prefeitura da Cidade do Rio de Janeiro e da Controladoria Geral do Município (pasta frontend/img) são de titularidade do Município do Rio de Janeiro e **não** estão abrangidos pela licença GNU AGPL v3+. Quem redistribuir ou modificar o programa deve substituí-los por identidade visual própria, salvo autorização do Município.
