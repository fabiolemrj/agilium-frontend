# Agilium Manager

Frontend Angular standalone para o Agilium Manager. O login chama
`POST /api/v1/auth/login` e envia `application: "MANAGER"`, usuário, senha e
código numérico da empresa, conforme o contrato da Manager API. A combo carrega
as opções em `GET /api/v1/auth/companies`. O identificador `companyId` é mantido
como texto no cliente e serializado como número JSON sem conversão JavaScript,
preservando a precisão do `Int64` do backend.

Os logotipos fornecidos para o sistema ficam em `public/assets/branding` e são
usados no login, na navegação e nos ícones do navegador. A fonte `Night Machine`
em `public/assets/fonts` é usada somente no título/wordmark do sistema.

## Desenvolvimento local

1. Inicie a Manager API em `http://localhost:5179` com uma configuração segura
   de Development.
2. Na raiz deste projeto, execute:

   ```bash
   npm install
   npm start
   ```

O servidor Angular atende em `http://localhost:4200` e encaminha `/api/v1` para
a API local usando `proxy.conf.json`. A API deve usar uma conta técnica
somente leitura para qualquer homologação do login; não use conta de alto
privilégio.

## Smoke test da tela com a API (sem banco)

Este teste confirma a ida e volta entre navegador, proxy e endpoint real, mas
não autentica um usuário. Ele inicia a API sem configuração de banco, então o
resultado esperado do POST é `503 AUTHENTICATION_NOT_CONFIGURED`.

Em um terminal PowerShell, inicie a API sem o perfil Development:

```powershell
Set-Location C:\Agilium.Backend\Agilium.Manager.API
Remove-Item Env:AGILIUM_LEGACY_MYSQL_CONNECTION_STRING -ErrorAction SilentlyContinue
Remove-Item Env:ConnectionStrings__LegacyMySql -ErrorAction SilentlyContinue
Remove-Item Env:AGILIUM_JWT_SIGNING_KEY -ErrorAction SilentlyContinue
$env:ASPNETCORE_ENVIRONMENT = 'Production'
dotnet run --no-launch-profile --urls http://127.0.0.1:5179
```

Em outro terminal, execute `npm start` neste projeto e abra
`http://127.0.0.1:4200/login`. Submeta valores fictícios. A mensagem
"A autenticação da API ainda não está configurada." confirma o percurso
completo sem tentativa de conexão ao MySQL.

Para validar um login bem-sucedido, encerre esse modo de smoke test e use uma
API configurada pelo DBA com conta MySQL somente leitura e um usuário de teste
autorizado. Não use credenciais reais em testes automatizados ou documentação.

## Consulta de usuários

A rota `/users` exibe a consulta global somente leitura, com busca por texto e
filtros de situação e perfil. A lista de perfis do filtro vem de
`GET /api/v1/profiles`; se essa consulta falhar, a listagem de usuários continua
disponível com os demais filtros. A tela não possui comandos de cadastro,
edição, desativação ou exclusão.

## Detalhe do usuário

A rota `/users/:userId` (acessada pelo ID na lista de usuários) mostra os dados
do usuário via `GET /api/v1/users/{id}` e as empresas autorizadas via
`GET /api/v1/users/{id}/companies`. A tela é somente leitura e trata estados de
carregamento, vazio, proibido, erro e usuário não encontrado.

## Perfis e permissões

A rota `/profiles` exibe os perfis cadastrados com a contagem de usuários e a
árvore de permissões do perfil selecionado, carregada de
`GET /api/v1/profiles/{profileId}/permissions`. A árvore é somente leitura e
segue a hierarquia legada (`hierarquia`, `subItem`, `ordem`). Não há comandos de
criação, edição ou gravação de permissões.

## Empresas e acessos

A rota `/companies` (item "Empresas e acessos" na navegação) lista as empresas
com a contagem de usuários autorizados (`GET /api/v1/companies`) e mostra, para
a empresa selecionada, os usuários autorizados
(`GET /api/v1/companies/{companyId}/users`) com link para o detalhe do usuário.
A tela é somente leitura e não exibe colunas fiscais ou segredos da empresa.

## Contas a pagar e receber

As rotas `/accounts-payable` e `/accounts-receivable` exibem a consulta das
contas (`GET /api/v1/payables` e `GET /api/v1/receivables`) com busca, filtro de
situação (Todas/Previstas/Consolidadas), **período** — campo (`Vencimento` ou
`Pagamento`) e datas `De`/`Até`, com o mês corrente como padrão, como no legado —
cartões de resumo (Total das Despesas/Receitas, vencendo hoje, vencidas e
consolidadas, com os rótulos legados) e paginação. A tabela segue as colunas do
legado: **Data Vencimento · Data Pagamento · Descrição (parcela / total) ·
Categoria · Fornecedor/Cliente · Situação · Valor · Valor Desconto · Valor
Acréscimos · Total · Tipo Conta · Parcela · Total Parcela · Ações**, e a lista
chega ordenada por vencimento decrescente, parceiro e parcela. Cada tela usa
apenas o seu tipo de parceiro (`GET /api/v1/payables/lookups` traz fornecedores,
`GET /api/v1/receivables/lookups` traz clientes ativos, categorias e o plano de
contas no formato `código - descrição`).

O CRUD usa as mesmas telas:

- "Nova conta" e "Editar" (coluna Ações) abrem um **modal** (`role="dialog"`,
  `aria-modal="true"`, `aria-labelledby` no título, foco inicial no diálogo).
  O modal fecha por `Esc`, clique no backdrop, botão fechar do cabeçalho ou
  "Cancelar".
- O formulário carrega as listas de `GET /api/v1/{payables|receivables}/lookups`
  (o parceiro do tipo da tela, categoria e plano de contas) e envia
  `POST`/`PUT` para `/api/v1/payables` ou `/api/v1/receivables`.
- A validação é por campo: cada controle inválido recebe `aria-invalid="true"`,
  `aria-describedby` e uma mensagem própria (`data-field-error`), o primeiro
  campo com problema recebe o foco e o formulário mostra "Corrija os campos
  destacados.". Editar o campo limpa o erro correspondente. Erros `400` da API
  (`ValidationProblemDetails.errors`) são mapeados para o campo equivalente e
  `FINANCE_REFERENCE_MISSING` (FK inexistente) exibe mensagem específica.
- "Excluir" pede confirmação e envia `DELETE`; contas consolidadas não exibem
  ações e a API responde `409` se houver tentativa de alteração. As mensagens de
  conflito reproduzem o legado ("Não é possível excluir essa despesa, pois ela
  está consolidada.", "Não é possível excluir essa conta por que ela está
  consolidada ou possui contas relacionadas consolidadas.", "Essa operação não
  pode ser realizada, pois um ou mais parcelas foram consolidadas!" e "Para criar
  novas parcelas, selecione a parcela nº 1 da conta a pagar!/a receber!").
- "Consolidar" (contas previstas) e "Desconsolidar" (consolidadas) chamam
  `POST /api/v1/{payables|receivables}/{id}/consolidate|reopen` após
  confirmação; a ação consolidada grava a data de pagamento e o lançamento no
  plano de contas.
- "Parcelas" (apenas na parcela raiz de contas previstas) abre um modal próprio
  para informar a quantidade de novas parcelas (1 a 60) e envia
  `POST .../installments`. O modal fecha por Esc, backdrop ou "Cancelar".
- Os comandos só aparecem com as tags de escrita do módulo
  (`TAG:2080`/`2083`/`2081`/`2085`/`2086` em pagar e
  `TAG:2088`/`2091`/`2089`/`2093`/`2094` em receber); sem nenhuma delas a tela
  mostra o selo "Somente leitura". A validação real é feita na API.

## Cadastros: produtos, clientes, fornecedores e unidades

As rotas `/products` (`/api/v1/products`), `/customers` (`/api/v1/clients`),
`/suppliers` (`/api/v1/suppliers`) e `/units` (`/api/v1/units`) são carregadas
sob demanda (`loadComponent`) e substituíram os placeholders. Todas usam a
política de leitura `TAG:1011` da API e controlam as ações pelas tags legadas de
cada módulo:

| Tela | Incluir | Alterar | Excluir | API |
|---|---|---|---|---|
| Produtos (`/products`) | `TAG:2057` | `TAG:2059` | `TAG:2058` | `/api/v1/products` |
| Clientes (`/customers`) | `TAG:2020` | `TAG:2023` | `TAG:2021` | `/api/v1/clients` |
| Fornecedores (`/suppliers`) | `TAG:2026` | `TAG:2029` | `TAG:2027` | `/api/v1/suppliers` |
| Unidades (`/units`) | `TAG:2007` | `TAG:2010` | `TAG:2008` | `/api/v1/units` |

Sem nenhuma tag de escrita a tela fica somente leitura (selo "Somente
leitura"); sem as tags de criar/alterar/excluir o respectivo botão não é
renderizado. A ocultação é apenas de interface: a API valida as tags no
servidor e responde `403`.

Comportamento comum:

- Listagens paginadas (`page`/`pageSize` = 20), busca com `maxlength=100` e
  filtros de situação e tipo, com estados explícitos de carregamento
  (`data-state="loading"`), vazio (`empty`), permissão negada (`forbidden`),
  erro com "Tentar novamente" (`error`) e conflito exibido em
  `data-action="error"`.
- "Novo ..." e "Editar" abrem um modal (`role="dialog"`, `aria-modal="true"`,
  `aria-labelledby`, foco inicial) que fecha por `Esc`, clique no backdrop,
  botão fechar do cabeçalho ou "Cancelar". No modal de edição o detalhe é
  carregado por `GET /api/v1/{products|clients|suppliers|units}/{id}`.
- Validação por campo no cliente espelha os limites da API; erros `400`
  (`ValidationProblemDetails.errors`) são mapeados de volta para os campos
  conhecidos e os códigos `403`/`404`/`409` geram mensagens específicas.
  `409 PRODUCT_IN_USE`/`CLIENT_IN_USE`/`SUPPLIER_IN_USE` também são exibidos
  na lista quando a exclusão é recusada.
- "Excluir" pede confirmação (`window.confirm`) e envia `DELETE`.

Especificidades:

- **Produtos**: colunas código, nome, tipo, classificação, preço, situação e
  grupo; a lista é exibida na ordem da API, do cadastro mais recente para o mais
  antigo (`IDPRODUTO DESC`, já que `produto` não tem coluna de data de cadastro).
  O modal de produto é mais largo que os demais (`min(100%, 960px)`) e usa
  grade de **três colunas** (quatro no IBPT), com campos longos — nome, código de
  serviço, CFOP da venda, CST de IPI/PIS/COFINS e último valor de compra —
  ocupando duas colunas; em telas menores a grade cai para duas e depois uma
  coluna (`product-form-dialog.component.scss`, complementando o
  `shared/form-dialog.scss`).
  O formulário é dividido em **sub-abas** (`role="tab"`/`tabpanel`, com
  `data-tab`/`data-panel`): **Dados gerais** (identificação: nome, classificação,
  tipo, situação — no legado o mesmo `STPRODUTO` é rotulado "Quando a venda for
  cancelada?" —, retorno ao estoque, "Utiliza balança?" (`STBALANCA`),
  departamento e marca; unidades e preço: unidade de compra/venda, relação,
  preço, quantidade mínima, custo médio e último valor de compra; volume),
  **Códigos fiscais** (código NCM, CEST, Sefaz, código de serviço e código ANP)
  e **Impostos** (CFOP da venda e origem do produto; ICMS: CST ou CSOSN +
  alíquota + redução de base de cálculo; ICMS ST: alíquota, MVA e redução; IPI,
  PIS e COFINS: CST + alíquota; e IBPT %). Se a validação falhar, o formulário
  abre a sub-aba do primeiro campo com erro.
  O **custo médio** (`VLCUSTOMEDIO`) é editável; o **último valor de compra**
  (`VLULTIMACOMPRA`) é somente leitura (`disabled`), como `dbVlUltimaCompra`
  (`ReadOnly = True`) no legado, e nem é enviado no payload — quem o atualiza são
  os movimentos de compra/estoque. A **origem do produto** (`STORIGEMPROD`) é uma
  combo fixa: `0` Nacional, `1` Estrangeira Importação Direta e `2` Estrangeira
  Adquirida Brasil (`DefinirComboSTOrigemProd`).
  As combos de **unidade de compra/venda**, **departamento**, **marca**, **CFOP
  da venda** e dos códigos **CST/CSOSN** vêm de `GET /api/v1/products/lookups`:
  `units` (cadastro de `unidade`: sigla gravada em `UNCOMPRA`/`UNVENDA`,
  descrição exibida, ordem por descrição, como em `RetornaQueryUnidade`),
  `taxRegime` (CRT da empresa), `cst`, `csosn`, `departments`
  (`prod_departamento` ativo da empresa, `RetornaQueryDepartamento`), `brands`
  (`prod_marca` ativa da empresa, `RetornaQueryMarca`) e `cfopSales` (`cfop` com
  `TPCFOP = 'S'`, exibido como `código - descrição`, `DefinirComboCFOPSaidaDB`).
  A combo de ICMS usa `cst` quando o CRT é 3 (Regime Normal) e `csosn` nos demais
  casos, exibindo `código - descrição` como em `DefinirComboCST`/`DefinirComboCSOSN`;
  IPI, PIS e COFINS usam sempre `cst`. O valor atual do produto (unidade, código
  tributário, departamento, marca ou CFOP) é sempre incluído nas opções, mesmo que
  não esteja na lista ativa; se o lookup falhar, unidades, códigos CST/CSOSN e
  CFOP viram entradas de texto (até 5, 5 e 4 caracteres), assim como os ids de
  departamento e marca (até 19 caracteres), com aviso. `groupId` e `subGroupId`
  continuam não editáveis: no
  cadastro vão nulos e, na edição, o formulário preserva os valores retornados
  pelo detalhe. Alterações de preço geram histórico em `prod_preco` na API.
  Cada linha da lista traz ainda as ações **Códigos de barras** e **Fotos**
  (visíveis também para usuários somente leitura, como as abas de detalhe do
  legado em `untLstProduto`), que abrem modais dedicados. Na coluna "Ações" os
  botões **Editar** e **Excluir** ficam na própria linha (condicionados a
  `TAG:2059`/`TAG:2058`, como antes) seguidos de um **botão de ícone** (três
  pontos, `svg.actions-icon`, sem texto) com `aria-haspopup="menu"`,
  `aria-label="Ações do produto {código}"` e
  `title="Ações da lista de produtos: {código} — {nome}"` (hint). Ele abre um
  menu suspenso (`role="menu"`, `aria-label="Ações do produto {código}"`,
  posicionado com `position: fixed` a partir do botão para não ser cortado pelo
  contêiner rolável da tabela) com as sublistas: **Códigos de barras**,
  **Fotos**, **Movimentação de estoque**, **Histórico de preços** e **Preços
  diferenciados**. A célula usa `width: 1%`/`white-space: nowrap` e os botões
  ficam em uma única linha (`.actions-cell .row-actions`), mantendo todas as
  linhas com a mesma largura e altura. O menu fecha ao escolher um item, ao
  clicar fora, ao apertar `Esc`, ao alternar de página e em
  rolagem/redimensionamento da janela. As três últimas abrem o modal `product-records-dialog`
  (`GET /api/v1/products/{id}/stock-movements`, `/price-history` e
  `/client-prices`): movimentação mostra data/hora, tipo (`Entrada`, `Saída`,
  `Transferência`, `Indefinido`), descrição, quantidade, estoque e usuário;
  histórico de preços mostra data/hora, usuário, preço anterior e preço novo; e
  preços diferenciados mostram cliente, diferença (`Desconto`/`Acréscimo`), tipo
  de valor (`Percentual`/`Valor`), valor, **valor a cobrar** — calculado no
  cliente com `CalculaPrecoProduto` (`productClientPriceCharge`) usando o preço
  atual do produto, exibindo `—` para tipos inválidos —, usuário e data/hora.
  Com `TAG:2059`, o modal de **Preços diferenciados** ganha o formulário de
  inclusão (Cliente — combo alimentada por
  `GET /api/v1/products/{id}/client-lookups`, clientes ativos —, Diferença,
  Tipo de valor, Valor e "Adicionar") e a ação "Excluir" por linha (com
  confirmação "Deseja realmente excluir o preço diferenciado selecionado?").
  As validações legadas são repetidas no cliente antes do POST ("Selecione um
  cliente.", "Preencha o valor.", desconto percentual `>= 100` e desconto em
  valor `>=` preço do produto com as mensagens de
  `untPrecoDiferenciado.btnAdcPrecoDifClienteClick`); erros `400` da API
  (`errors.value`/`errors.clientId`) são traduzidos em mensagem. Sem `TAG:2059`
  o formulário e a coluna "Ações" não são renderizados.
  Cada modal de sublista tem estados explícitos de carregamento, vazio, acesso
  negado e erro com "Tentar novamente":
  - **Códigos de barras** (`product-barcodes-dialog`): lista
    `GET /api/v1/products/{id}/barcodes` (`code` + "Remover"), campo "Novo código
    de barras" (até 50 caracteres) com "Adicionar"; o código é aparado e a lista
    é reordenada por código como na API. `409 BARCODE_IN_USE` exibe a mensagem
    legada "O código de barras digitado já está cadastrado em um produto.";
    exclusão pede a mesma confirmação do legado ("Deseja realmente excluir o
    código de barras selecionado?"). Sem `TAG:2059` as ações de escrita não são
    renderizadas (selo de somente leitura).
  - **Fotos** (`product-photos-dialog`): lista
    `GET /api/v1/products/{id}/photos` (descrição + data/hora de cadastro) e
    mostra a prévia da foto selecionada, baixada de
    `GET /api/v1/products/{id}/photos/{photoId}/content` e exibida como data URL
    (JPEG). Com `TAG:2059` permite **Nova foto** (upload de arquivo JPEG até
    5 MB, enviado como `contentBase64`), **Salvar descrição** (até 255
    caracteres; string vazia limpa), **Substituir imagem** e **Remover foto**
    (confirmação legada "Deseja realmente remover a foto do produto?"). Arquivos
    não JPEG são recusados no cliente antes de qualquer requisição.
- **Clientes**: a tabela usa `clientId` textual (parte no código) e mostra
  documento, cidade/UF. O formulário alterna entre pessoa física (CPF, RG, data
  de nascimento) e jurídica (razão social, CNPJ, inscrição estadual); na
  edição o tipo de pessoa fica bloqueado, como no legado. Edita o endereço
  principal (deixar "Endereço" em branco mantém o atual na edição) e os
  contatos (`contato` + `cli_contato`, tipos 1–9), com validação de e-mail para
  o tipo E-mail. Os demais endereços (cobrança, faturamento, entrega) não são
  editados pela tela e permanecem inalterados porque a API recebe `null` nesses
  campos.
- **Fornecedores**: o modal (`min(100%, 880px)`, `supplier-form-dialog.component.scss`)
  divide o formulário em **sub-abas** (`role="tab"`/`tabpanel`):
  **Identificação** (razão social, tipo de pessoa, nome fantasia, CPF/CNPJ,
  inscrição estadual, tipo fiscal e situação), **Endereço** (endereço, número,
  complemento, bairro, CEP, cidade, UF e país) e **Contatos** (o mesmo editor de
  Clientes). Cada aba usa grade de **três colunas** que cai para duas e depois
  uma em telas menores; razão social, nome fantasia e endereço ocupam duas
  colunas. Razão social e endereço podem ser vistos no cadastro; se um erro
  estiver em outra aba, o modal **troca para a aba do primeiro campo inválido**
  (validação local e `400` da API). O tipo de pessoa continua alterável e, na
  edição, endereço em branco mantém o atual (`address: null`). Contatos são
  substituídos em bloco ao salvar. Na **lista** (`suppliers-page.component.scss`,
  tabela `.suppliers-table`), a coluna "Cidade / UF" reúne cidade e UF, o tipo
  de pessoa vira etiqueta (`.type-tag`), razão social e fantasia podem quebrar
  em duas linhas em vez de alargar a tabela e a coluna "Ações" fica à direita
  com `Editar`/`Excluir` sempre na mesma linha (`flex-wrap: nowrap`) e alinhados
  pela base da célula, mantendo todas as linhas com a mesma altura de ação.
- **Unidades**: colunas sigla, descrição e situação (sem coluna de ações quando
  o usuário não tem `TAG:2010`/`TAG:2008`). O modal envia a sigla em maiúsculas
  (`maxlength=5`), descrição (`maxlength=30`) e situação; `unitId` é textual.
  `409 UNIT_SIGLA_IN_USE` aparece no modal e `409 UNIT_IN_USE` na lista
  ("a unidade está vinculada a produtos"). A tela é acessível pelo item
  "Unidades" do grupo **Cadastros** no menu lateral (`/units`) e pelo card
  "Unidades" do painel (`/dashboard`).

## Estoque

A rota `/inventory` (`/api/v1/inventory`) é carregada sob demanda
(`loadComponent`), com leitura na política `TAG:1011` e ações pelas tags legadas
do módulo `2900`:

| Ação | Tag |
|---|---|
| Novo estoque | `TAG:2051` |
| Editar | `TAG:2054` |
| Excluir | `TAG:2052` |

- Lista (`inventory-page.component.scss`) com descrição, tipo como etiqueta
  (Combustível/Almoxarifado), capacidade (exibida só para Combustível),
  situação e quantidade de produtos, com busca pela descrição, filtros de tipo e
  situação, paginação de 20 e estados loading/empty/forbidden/error.
- A coluna **Ações** fica à direita e sempre traz o botão de ícone de três
  pontos (`title="Sublistas do estoque: {descrição}"`,
  `aria-label="Sublistas do estoque {descrição}"`), inclusive para usuários
  somente leitura; `Editar` e `Excluir` aparecem conforme as tags.
- `inventory-form-dialog` (`shared/form-dialog.scss`): descrição (até 50), tipo
  de estoque, capacidade (campo texto decimal que aceita vírgula, exibido
  somente para Combustível) e situação; envia `POST`/`PUT` no contrato da API e
  mapeia erros 400/401/403/404/409.
- `inventory-records-dialog` (modal `min(100%, 880px)` com sub-abas
  `role="tab"`): **Produtos e saldos** (`GET /api/v1/inventory/{id}/products`),
  **Movimentação** (`.../movements`, tipo 1 Entrada / 2 Saída / 3
  Transferência) e **Composição** (`.../composition`), com carga sob demanda por
  aba e estados de carregamento, vazio, permissão e erro com "Tentar novamente".
  Cada sublista é paginada de 50 em 50 (`page`/`pageSize`) com controles
  "‹ ›" e o resumo "N registros · Página X de Y"; a aba **Produtos e saldos**
  ainda tem busca por nome ou código do produto (`search`), que volta para a
  primeira página.
- "Excluir" pede confirmação e exibe `409 INVENTORY_IN_USE` na lista
  ("o estoque possui produtos, movimentações ou composição vinculados").

## Devoluções

A rota `/returns` (`/api/v1/returns`) é carregada sob demanda (`loadComponent`),
com leitura na política `TAG:1011` e ações pelas tags legadas do módulo `5000`:

| Ação | Tag |
|---|---|
| Nova devolução | `TAG:2168` |
| Editar (somente Aberta) | `TAG:2171` |
| Cancelar (somente Aberta) | `TAG:2169` |
| Realizar (somente Aberta) | `TAG:2173` |
| Gerar vale troca (Realizada sem vale) | `TAG:2174` |

- Lista (`returns-page.component.scss`) com **Código · Situação (Aberta /
  Realizada / Cancelada) · Data/hora · Venda (caixa + nº da venda + data) ·
  Cliente · Motivo · Valor · Vale · Ações**; busca por código, cliente ou motivo,
  filtro de situação, paginação de 20 e estados loading/empty/forbidden/error.
- "Editar", "Realizar", "Cancelar" e "Vale" só aparecem conforme o status e a
  tag; cada um pede confirmação (`window.confirm`) e os conflitos `409` são
  exibidos na lista (`RETURN_NOT_OPEN`, `RETURN_VOUCHER_EXISTS`,
  `RETURN_WITHOUT_STOCK`, `RETURN_ITEM_NOT_ACTIVE`, `RETURN_NOT_REALIZED`).
- `return-form-dialog`: motivo (motivos ativos da empresa), data da venda
  (`input type=date`, recarrega as vendas ativas da data via
  `GET /returns/lookups?date=`), venda (combo com caixa/venda/valor), cliente
  derivado da venda (somente leitura) e a tabela de **itens da venda** com
  seleção, quantidade e valor devolvidos (ao selecionar, herda a quantidade e o
  total vendidos, como o clique legado), itens já devolvidos ficam desabilitados,
  total da devolução calculado na tela e observação (até 200).
- `return-records-dialog` (modal `min(100%, 880px)` com sub-abas `role="tab"`):
  **Itens da devolução** (`GET /returns/{id}/items`), **Itens da venda**
  (`.../sale-items`, com situação e o que foi devolvido) e **Vale troca**
  (`.../voucher`, cartão com código, código de barras, tipo, situação, valor e
  data/hora), com carga sob demanda por aba e estados de carregamento, vazio,
  permissão e erro com "Tentar novamente".

## Compras

A rota `/purchases` (`/api/v1/purchases`) é carregada sob demanda
(`loadComponent`), com leitura na política `TAG:1011` e ações pelas tags legadas
da área `3400`:

| Ação | Tag |
|---|---|
| Nova compra | `TAG:2067` |
| Importar XML da NFe | `TAG:2067` |
| Editar (Aberta e não importada) | `TAG:2070` |
| Cadastrar produtos pendentes (menu Ações; Aberta) | `TAG:2070` |
| Manifestar aceite / sem aceite (aba Fiscal / NFe) | `TAG:2070` |
| Efetivar compra (menu Ações; somente Aberta) | `TAG:2072` |
| Cancelar (Aberta ou Efetivada) | `TAG:2068` |

- Lista (`purchases-page.component.scss`) com **Código · Situação (Aberta /
  Efetivada / Cancelada, com selo "Importada") · Data · Fornecedor · Turno
  (`dd/MM/yyyy · Nº n`) · Nota fiscal (nº/série + tipo de comprovante) · Itens
  (total e "n pendente(s)" quando há itens sem produto) · Valor · Ações**; busca
  por código, nº da nota, fornecedor ou data, filtro de situação, paginação de
  20 e estados loading/empty/forbidden/error. Na linha ficam `Editar` e
  `Cancelar`; quando há ação disponível aparece o botão **Ações ▾**, que abre um
  menu suspenso (`position: fixed`, como o da lista de produtos, fechado com
  clique fora, `Esc`, rolagem ou redimensionamento) com **Efetivar compra**
  (`TAG:2072`, compra Aberta) e **Cadastrar produtos pendentes (n)** (`TAG:2070`,
  compra Aberta com itens sem produto). Ao lado, o botão de três pontos continua
  abrindo apenas as sublistas.
- "Efetivar" pede confirmação e alerta sobre entrada em estoque/custos;
  "Cancelar" avisa que a entrada de estoque será estornada quando a compra está
  Efetivada; "Cadastrar produtos pendentes" confirma o cadastro automático dos
  itens sem produto. Conflitos `409` são exibidos na lista (`PURCHASE_NOT_OPEN`,
  `PURCHASE_NOT_CANCELLABLE`, `PURCHASE_WITHOUT_ITEMS`,
  `PURCHASE_ITEM_WITHOUT_PRODUCT`, `PURCHASE_PRODUCT_NOT_ACTIVE`,
  `PURCHASE_HAS_ACCOUNTING_ENTRY`) e o `400 items` do Efetivar aponta produtos,
  estoques e quantidades; falhas genéricas de gravação também têm mensagem
  própria (`400` com campo `value` → valor acima do tamanho permitido; `503` →
  serviço indisponível).
- `purchase-form-dialog` (modal `min(100%, 1260px)`): cabeçalho em grade de 3
  colunas com fornecedor, turno, tipo de comprovante, datas da compra e da nota,
  CFOP (padrão `1102`), nº/série/chave da NFe; bloco **Valores da nota** (frete,
  seguro, outras despesas, desconto, isenção, ICMS, IPI, ICMS retido) e a
  tabela de **itens** com busca de produtos no servidor
  (`GET /purchases/lookups/products?search=`), seleção do produto (preenche
  relação e descrição), descrição NF, unidade (datalist das unidades ativas),
  quantidade, relação, valor unitário, custo unitário e total calculados,
  estoque, CFOP, EAN, NCM, CEST e novo preço de venda, além de "Adicionar item" e
  "Remover". Totais (produtos e compra) calculados na tela com a fórmula legada.
  Compra importada (`STIMPORTADA = 1`) abre somente leitura, sem "Salvar" e sem
  edição de itens, com aviso para usar Efetivar/Cancelar/Produtos na lista.
- `purchase-nfe-import-dialog` (botão **Importar XML da NFe** no cabeçalho,
  `TAG:2067`): campo de arquivo `.xml` (limite de 2 MB; arquivo vazio é
  recusado sem chamar a API), leitura com `FileReader` e preview por
  `POST /purchases/import-nfe/preview`. O resumo mostra emitente, destinatário,
  fornecedor cadastrado/não cadastrado, nº/série/emissão, totais e chave de
  acesso, avisos de chave já importada (`PURCHASE_INVOICE_KEY_IN_USE`) e de CNPJ
  do destinatário diferente da empresa logada, além dos itens com "Produto não
  cadastrado" (sem produto vinculado). As opções **Cadastrar o fornecedor
  automaticamente** (quando o emitente não está cadastrado) e **Importar mesmo
  assim (CNPJ diferente)** aparecem só quando necessárias e são obrigatórias
  para habilitar o botão **Importar compra**; a compra é criada por
  `POST /purchases/import-nfe` e a lista é recarregada na página 1 com a
  mensagem "Compra importada com sucesso.". Erros de XML inválido e conflitos
  (`PURCHASE_INVOICE_KEY_IN_USE`, `PURCHASE_SUPPLIER_NOT_FOUND`,
  `PURCHASE_FOREIGN_COMPANY_NOT_ACCEPTED`, `400 items`/`xml`, `403`, `503`) têm
  mensagens próprias.
- `purchase-records-dialog` (modal `min(100%, 1120px)` com sub-abas
  `role="tab"`, aberto pelo botão de três pontos): **Itens da compra**
  (`GET /purchases/{id}/items`, com selo "Produto não cadastrado" em vermelho e
  "Pendente" para produto pendente) e **Fiscal / NFe** (`.../fiscal`, com
  manifesto, indicador de XML armazenado, chave de acesso, nº, série e data da
  nota), com carga sob demanda por aba e estados de carregamento, vazio,
  permissão e erro com "Tentar novamente". Com `TAG:2070` e XML armazenado, a
  aba fiscal ganha **Manifestar aceite** e **Manifestar sem aceite**
  (`POST /purchases/{id}/manifest`, `{ status: 1 | 2 }`, com confirmação), o
  botão do estado atual fica desabilitado e a aba é recarregada com a mensagem
  de sucesso; conflitos `PURCHASE_WITHOUT_FISCAL` e `PURCHASE_NOT_MANIFESTABLE`
  têm mensagem própria. As ações da compra (Efetivar / Cadastrar produtos
  pendentes / Cancelar) ficam fora deste modal: no menu suspenso **Ações ▾** e
  na linha da lista, respectivamente.
- O item `Compras` já existia no menu lateral (`app.ts`) e no painel
  (`dashboard-page.component.ts`), apontando para `/purchases`.

## Classificações de produtos (grupos, departamentos e marcas)

Três rotas carregadas sob demanda (`loadComponent`), com leitura na política
`TAG:1011` e ações pelas tags legadas:

| Tela | Rota | Novo | Editar | Excluir |
|---|---|---|---|---|
| Grupos de produtos | `/product-groups` | `TAG:2012` | `TAG:2015` | `TAG:2013` |
| Departamentos | `/product-departments` | `TAG:2176` | `TAG:2179` | `TAG:2177` |
| Marcas | `/product-brands` | `TAG:2182` | `TAG:2185` | `TAG:2183` |

- **Grupos** (`product-groups/`): lista com **Código · Nome · Situação ·
  Produtos · Ações** (Editar, Excluir e o botão de três pontos `Subgrupos do
  grupo`), busca por nome/código, filtro de situação, paginação de 20 e estados
  loading/empty/forbidden/error. `product-group-form-dialog` cria/edita o grupo
  (nome até 50 e situação). Exclusão com `409 PRODUCT_GROUP_IN_USE` mostra "Não é
  possível excluir: o grupo está associado a produtos ou possui subgrupos.".
- `product-subgroups-dialog` (aberto pelo botão de três pontos, com o rótulo
  `código — nome` no subtítulo) lista os subgrupos do grupo com formulário
  inline para **Adicionar/Editar** (nome até 50 + situação) e ações
  Editar/Excluir por linha; as escritas exigem `TAG:2015` (sem a tag o diálogo
  fica somente leitura). Trata `409 PRODUCT_SUBGROUP_IN_USE` ("Não é possível
  excluir: o subgrupo está associado a produtos."), estados vazio
  ("Este grupo não possui subgrupos."), erro com "Tentar novamente" e permissão;
  cada alteração emite `changed` e recarrega a lista de grupos.
- **Departamentos** (`/product-departments`) e **Marcas** (`/product-brands`)
  usam a mesma página parametrizada (`product-classifications/`,
  `ProductClassificationPageComponent` com `data: { kind }` na rota):
  **Código · Nome · Situação · Produtos · Ações**, busca por nome/código, filtro
  de situação, paginação e `product-classification-form-dialog` (nome limitado a
  50 para departamentos e 30 para marcas, mais situação). `409
  PRODUCT_DEPARTMENT_IN_USE` / `PRODUCT_BRAND_IN_USE` são traduzidos na lista.
- O formulário de produto (`products/product-form-dialog`) ganhou os selects
  **Grupo** e **Subgrupo** alimentados por `groups`/`subGroups` de
  `GET /products/lookups`: o subgrupo é filtrado pelo grupo selecionado, o valor
  atual do produto é preservado quando o lookup não traz o registro (grupo/subgrupo
  inativo ou falha do lookup, que cai para campo texto livre) e trocar o grupo
  limpa o subgrupo quando ele não pertence ao novo grupo.
- Itens `Grupos de produtos`, `Departamentos` e `Marcas` adicionados ao menu
  lateral (grupo **Cadastros**) e ao painel inicial.

## Motivos de devolução

A rota `/return-reasons` (`/api/v1/returns/reasons`) é carregada sob demanda
(`loadComponent`), com leitura em `TAG:1011` e ações pelas tags legadas da área
`4700`: **Novo motivo** `TAG:2151`, **Editar** `TAG:2154` e **Excluir**
`TAG:2152`.

- Lista (`return-reasons-page.component` + `shared/directory-page.scss`) com
  **Descrição do motivo · Situação · Devoluções · Ações**, busca por descrição,
  filtro de situação, paginação de 20 e estados loading/empty/forbidden/error
  (sem nenhuma tag de escrita aparece o selo "Somente leitura").
- `return-reason-form-dialog` cria/edita o motivo com **Descrição do motivo**
  (até 50 caracteres) e **Situação** (Ativo/Inativo), com erros de validação
  local, mapeamento de `400`/`401`/`403`/`404`/`409` e confirmação antes de
  excluir. `409 RETURN_REASON_IN_USE` exibe "Não é possível excluir: o motivo
  está vinculado a devoluções.".
- Item `Motivos de devolução` no menu lateral (grupo **Operações**, ao lado de
  **Devoluções**) e card no painel inicial.

## Pontos de venda (PDV)

A rota `/pdvs` (`/api/v1/pdvs`) é carregada sob demanda (`loadComponent`), com
leitura em `TAG:1011` e ações pelas tags legadas da área `4100`: **Novo PDV**
`TAG:2121`, **Editar** `TAG:2124`, **Excluir** `TAG:2122` e **Desassociar
máquina** `TAG:2126`.

- Lista (`pdvs-page.component` + `shared/directory-page.scss`) com **Código ·
  Descrição · Situação · Máquina · Estoque · Ações**, busca por código,
  descrição ou estoque, filtro de situação, paginação de 20 e estados
  loading/empty/forbidden/error. Sem nenhuma tag de escrita aparece o selo
  "Somente leitura".
- A ação **Desassociar máquina** só aparece nas linhas com máquina associada,
  pede confirmação ("Confirma a desassociação da máquina do PDV selecionado?") e
  recarrega a lista; `409 PDV_MACHINE_NOT_ASSOCIATED` exibe "O PDV selecionado
  já está desassociado." e `409 PDV_IN_USE` na exclusão exibe "Não é possível
  excluir: o PDV está vinculado a caixas ou pedidos.".
- `pdv-form-dialog` (modal `min(100%, 880px)`) tem as sub-abas **Identificação**
  (código — vazio gera a sequência da empresa —, descrição, situação, estoque
  via `/pdvs/lookups`, máquina somente leitura e certificado digital com caminho
  e senha) e **Periféricos** (impressora de cupom, porta, usa gaveta e a balança
  com modelo, porta COM, baud rate, data bits, paridade, stop bits e handshake
  nos mesmos valores do `UntConfig` legado). A senha do certificado nunca é
  exibida: o campo aparece vazio com o aviso "Senha armazenada — deixe em branco
  para manter", aceita nova senha e, quando existe senha gravada, oferece
  "Limpar senha do certificado" (envia `certificatePassword: ""`; em branco
  envia `null`). A gaveta marcada exige a porta da impressora, como no legado.
  Erros `400` são mapeados nos campos (trocando de sub-aba quando necessário) e
  `409 PDV_CODE_IN_USE` vai para o campo de código.
- Item `Pontos de venda` no menu lateral (grupo **Cadastros**) e card no painel
  inicial.

## Moedas

A rota `/currencies` (`/api/v1/currencies`) é carregada sob demanda
(`loadComponent`), com leitura em `TAG:1011` e ações pelas tags legadas da área
`4200`: **Nova moeda** `TAG:2128`, **Editar** `TAG:2131` e **Excluir**
`TAG:2129`.

- Lista (`currencies-page.component` + `shared/directory-page.scss` e scss
  próprio para a tabela larga e a prévia do botão) com **Código · Descrição ·
  Situação · Tipo Doc. Fiscal · Tipo Moeda · Taxa Adm. · Situação Troco · Tecla
  de Atalho · Exemplo Botão · Ações**; busca por descrição ou código, filtro de
  situação, paginação de 20 e estados loading/empty/forbidden/error. A coluna
  **Exemplo Botão** desenha a moeda com as cores gravadas (`buttonColor` de
  fundo, `fontColor` na fonte), reproduzindo o `gridDrawColumnCell` legado; sem
  tags de escrita aparece o selo "Somente leitura".
- `currency-form-dialog` (modal `min(100%, 820px)`) tem as seções
  **Identificação** (código — vazio gera a sequência da empresa —, descrição,
  situação, tipo de documento fiscal, tipo de moeda e situação de troco) e
  **Botão no PDV** (cor do botão e cor da fonte em seletores de cor, tecla de
  atalho com a lista legada `Nenhum`/`F2..F11`/`Ctrl+0..9`, taxa administrativa
  opcional de 0 a 100 e a prévia "Exemplo do botão").
- Conflitos: `409 CURRENCY_CODE_IN_USE` vai para o campo de código ("Já existe
  uma moeda com este código.") e `409 CURRENCY_SHORTCUT_IN_USE` para o campo da
  tecla com a mensagem legada "A tecla de atalho X já está em uso pela moeda Y"
  (o nome vem de `currency` na resposta); `409 CURRENCY_IN_USE` na exclusão
  exibe "Não é possível excluir: a moeda está vinculada a caixas, vendas ou
  pedidos.".
- Item `Moedas` no menu lateral (grupo **Cadastros**, depois de Pontos de venda)
  e card no painel inicial.

## Funcionários

A rota `/employees` (`/api/v1/employees`) é carregada sob demanda
(`loadComponent`), com leitura em `TAG:1011` e ações pelas tags legadas da área
`2600`: **Novo funcionário** `TAG:2032`, **Editar** `TAG:2035` e **Excluir**
`TAG:2033`.

- Lista (`employees-page.component` + `shared/directory-page.scss` e scss
  próprio para a tabela larga) com **Código · Nome · CPF · Código RFID ·
  Situação · Turno · Usuário · Perfil (C.A) · Empresa · Ações**; busca por
  nome, código, CPF ou código RFID, filtro de situação, paginação de 20 e estados
  loading/empty/forbidden/error. Sem tags de escrita aparece o selo "Somente
  leitura".
- `employee-form-dialog` (modal `min(100%, 920px)`) tem três abas:
  **Identificação** (código — vazio gera a sequência da empresa —, nome,
  situação, turno Diurno/Noturno, tipo de funcionário Usuário Padrão/Entregador,
  caixa "É Noturno", CPF, RG, código RFID, data de admissão e data de demissão),
  **Acesso ao sistema** (usuário de acesso, alimentado por
  `GET /api/v1/employees/lookups?employeeId=`, que só lista usuários sem vínculo
  com outro funcionário da empresa; quando os lookups falham o campo vira texto
  livre com o id do usuário) e **Endereço** (rua, número, complemento, bairro,
  CEP, cidade, UF, país e ponto de referência, com o `ibge` do endereço existente
  preservado no envio).
- Normalização do legado ao abrir a edição: `TPFUNCAO` nulo vira `Usuário Padrão`
  e `NUTURNO` nulo/inválido vira `Diurno`; o endereço só é enviado quando algum
  campo é preenchido (endereço vazio vai como `null` e não apaga o existente).
- Conflitos e validação: `409 EMPLOYEE_CODE_IN_USE` vai para o campo de código
  ("Já existe um funcionário com este código."), `409 EMPLOYEE_USER_IN_USE` para
  o campo de usuário ("Este usuário de acesso já está vinculado a outro
  funcionário.") com troca para a aba **Acesso ao sistema**, e erros `400`
  (`code`, `name`, `shift`, `nightShift`, `role`, `cpf`, `rg`, `rfidCode`,
  `hiredAt`, `dismissedAt`, `userId`, `address.*`) destacam o campo e abrem a aba
  correspondente. A data de demissão anterior à admissão é barrada no cliente
  ("A data de demissão não pode ser anterior à data de admissão."). `409
  EMPLOYEE_IN_USE` na exclusão exibe "Não é possível excluir: o funcionário está
  vinculado a caixas ou pedidos.".
- Fora do escopo (mensagem na aba **Acesso ao sistema**): a criação do usuário
  (`btCadUsuario` legado) e a autorização por empresa (`TAG:2043`) ficam nas
  telas de usuários e empresas; `TAG:2034` e `TAG:2036` não têm operação.
- Item `Funcionários` no menu lateral (grupo **Cadastros**, depois de Moedas) e
  card no painel inicial.

## Categorias financeiras

A rota `/financial-categories` (`/api/v1/finance/categories`) é carregada sob
demanda (`loadComponent`), com leitura em `TAG:1011` e ações pelas tags legadas
da área `3800`: **Nova categoria** `TAG:2096`, **Editar** `TAG:2099` e
**Excluir** `TAG:2097` (`TAG:2098` e `TAG:2100` não têm operação).

- Lista (`financial-categories-page.component` + `shared/directory-page.scss`)
  com **Nome · Situação · Ações**, busca por nome, filtro de situação
  (Todos/Ativos/Inativos), paginação de 20 e estados loading/empty/forbidden/error.
  Sem tags de escrita aparece o selo "Somente leitura".
- `financial-category-form-dialog` (modal) com **Nome** (até 20 caracteres) e
  **Situação** (Ativo/Inativo); validação por campo e mensagens para `400`,
  `401`, `403`, `404` e `409`.
- Conflito de exclusão: `409 FINANCIAL_CATEGORY_IN_USE` exibe "Não é possível
  excluir: a categoria está vinculada a contas a pagar ou a receber." (categorias
  usadas podem ser inativadas).
- Item `Categorias financeiras` no menu lateral (grupo **Financeiro**, depois de
  Contas a receber).

## Caixas e turnos

As rotas `/cash-registers` e `/shifts` substituem o antigo placeholder
"Caixa e turnos" e são carregadas sob demanda (`loadComponent`); a leitura exige
`TAG:1011` e os itens do menu **Caixas** e **Turnos** ficam no grupo
**Operações**. Caixas seguem somente leitura; turnos têm abertura e fechamento
quando o usuário tem `TAG:2135` (abrir) e `TAG:2136` (fechar).

- **Caixas** (`cash-registers-page.component`): busca por número do caixa, ponto
  de venda ou operador, filtro de situação (Todos/Abertos/Fechados), paginação de
  20 e a tabela legada **Nº Caixa · Funcionário · Situação · Data Abertura ·
  Valor Abertura · Data Fechamento · Valor Fechamento · Turno · Ponto de Venda ·
  Ações**. Em caixa aberto, "Valor Fechamento" mostra o saldo corrente
  (`VLABT + vendas + suprimentos − sangrias`), como no `cdslistaVLFECHGetText`
  legado.
- **Vendas / Moedas** (`cash-register-records-dialog`) abre um modal com as três
  sublistas do caixa: **Vendas** (Nº Venda, Data/Hora, Valor, Acréscimos,
  Descontos, Total, Situação, Cliente, CPF do Cliente), **Movimentações** (Tipo
  Sangria/Suprimento, Descrição, Valor, Situação) e **Moedas** (Moeda, Total
  Recebido (Original), Valor Recebido (Corrigido), Usuário Correção, Corrigido
  em). Cada aba é carregada sob demanda na primeira abertura, tem paginação
  própria (50 registros) e estados de carregamento, vazio, erro e permissão.
  Caixas abertos abrem direto em **Movimentações** (como o uso do operador) e
  fechados em **Vendas**. As listas vazias têm mensagem própria por aba — Vendas
  "Nenhuma venda registrada neste caixa.", Movimentações "Nenhuma sangria ou
  suprimento registrado neste caixa." e Moedas "As moedas do caixa são geradas no
  fechamento. Este caixa está aberto, então ainda não há moedas registradas."
  (caixa aberto) ou "Nenhuma moeda registrada no fechamento deste caixa." (caixa
  fechado) — porque no legado `caixa_moeda` só nasce no `FecharCaixa` e
  `caixa_mov` só nasce de sangria/suprimento: os 4 caixas abertos da base têm
  vendas, mas nenhuma moeda ou movimentação, como no `untLstCaixa` do Delphi. Na
  aba **Moedas**, o valor corrigido aparece como `—`
  enquanto `VLMOEDACORRECAO` não foi preenchido (a API devolve `correctedAmount`
  nulo). Quem tem `TAG:2158` vê o botão **Realizar Correção**
  (`data-action="correct-coin"`), habilitado só depois de selecionar uma moeda
  na lista (linha com `aria-selected="true"`); ele abre o modal
  `coin-correction-dialog` com os campos do `untCaixaCorrecaoMoeda` legado
  (Moeda, Valor Original do Fechamento do Caixa, Corrigido em e "Valor correto
  do fechamento" em `#coin-correction-amount`), envia
  `POST /api/v1/cash-registers/{id}/coins/{coinId}/correction` e atualiza a linha
  no lugar com "Correção de moeda realizada com sucesso.".
- **Turnos** (`shifts-page.component`): busca por empresa, usuário, nº do turno ou
  observação, período por data do turno (`De`/`Até`) e a tabela legada **Data do
  Turno · Nº do Turno · Abertura · Fechamento · Empresa · Usuário de Abertura ·
  Usuário de Fechamento · Observações do Fechamento** (mais a coluna **Ações**
  quando o usuário tem `TAG:2136`). O botão **Abrir turno** (`data-action="open-shift"`)
  aparece com `TAG:2135`, fica desabilitado quando a página já mostra um turno
  aberto e chama `POST /api/v1/shifts/open` (mensagem "Turno nº N aberto com
  sucesso!"); conflitos e falhas aparecem em `data-action="error"` com as
  mensagens legadas ("Já existe um turno aberto para a empresa.", "Não é possível
  fechar o turno: existe caixa aberto neste turno.", "Turno já está fechado.",
  "Turno não encontrado.", "Sem permissão para abrir ou fechar turnos.").
  A ação **Fechar turno** (`data-close-shift="<id>"`) só aparece nos turnos sem
  `closedAt` e abre o modal `shift-close-dialog` com os campos do `untFecharTurno`
  legado (Empresa, Nº do Turno, Data do Turno, Usuário de Abertura, Data/Hora de
  Início) e o textarea de observações (`#shift-close-observations`, até 255
  caracteres), enviando `POST /api/v1/shifts/{id}/close`. O sucesso mostra "Turno
  fechado com sucesso!", fecha o modal e recarrega a lista; o erro mantém o modal
  aberto com a mensagem mapeada.

## Sessão

O JWT fica apenas em memória e é enviado como `Authorization: Bearer` nas
requisições à mesma origem. Atualizar ou fechar a aba encerra a sessão. Uma
resposta `401` em uma requisição autenticada também limpa a sessão e retorna ao
login.

Em produção, o host do frontend deve encaminhar `/api/v1` à Manager API por um
reverse proxy HTTPS. Nenhum segredo ou endereço de banco é armazenado no
frontend.

## Validação

```bash
npm run build
npm test -- --watch=false
```
