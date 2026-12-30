# Agilium PDV

Frontend Angular 22 da frente de loja do Agilium, consumindo a `Agilium.PDV.API`.

## Estado atual

Fora do projeto Delphi:

- login do operador (`POST /api/v1/auth/login`, JWT com `application = PDV`) com
  mensagens específicas para `USER_NOT_AUTHORIZED_FOR_COMPANY`, `USER_INACTIVE`,
  `LICENSE_NOT_FOUND`, `LICENSE_VALIDATION_PENDING`,
  `LICENSE_ONLINE_VALIDATION_REQUIRED` e `LICENSE_INVALID` (códigos devolvidos
  pela PDV API em `Development`);
- shell com barra superior, operador logado e logout;
- tela `/operations` com o status do operador (`GET /api/v1/pdv/operator/status`):
  - turno aberto (número, data, abertura);
  - caixa aberto (número, abertura, saldo inicial, vendas, suprimentos, sangrias, saldo);
  - ações de `Abrir turno` (`TAG:2135`), `Fechar turno` (`TAG:2136`),
    `Abrir caixa` (`TAG:2138`), `Fechar caixa` (`TAG:2139`),
    `Sangria` (`TAG:2140`) e `Suprimento` (`TAG:2141`);
  - diálogos para máquina do caixa, observações de fechamento, sangria final e movimentos;
  - atalho `Venda (F10)` → `/sale` quando o caixa está aberto e o perfil tem
    `TAG:2143` (ou `Consultar venda` com `TAG:2144`).
- tela `/sale` (venda):
  - **indicador de modo** no topo (`[data-sale-mode]`), para o operador saber em
    qual estado a tela está:
    - `idle` — `Caixa livre — próximo cliente`, orientando a pressionar `F2`
      (Nova venda) ou lançar um produto (com perfil somente consulta exibe
      `Modo consulta`);
    - `new` — `Nova venda em andamento`, com a quantidade de itens e o total (ou
      `Nenhum item lançado`) e o botão `Cancelar venda (F11)` quando o perfil tem
      `TAG:2144`; entra em modo nova venda pelo `F2`/botão `Nova venda`, ao
      lançar o primeiro produto ou ao selecionar um cliente;
    - `completed` — `Venda nº N registrada`, orientando a usar `F2` para iniciar
      outra venda;
    - `F2`/`Nova venda` com venda em andamento não descarta o carrinho: exibe
      `Já existe uma venda em andamento` (mesma regra do legado `NovaVenda`);
  - **tela inicial de venda** (`[data-idle-screen]`, exibida quando o modo não é
    `new`, ou seja, caixa livre e venda recém-concluída), equivalente ao
    `AlternarImagem(False)` do legado (que esconde o Painel de venda e mostra a
    imagem de espera):
    - título do estado (`Pronto para atender` / `Pronto para o próximo cliente`),
      contexto do operador (nome, caixa nº, turno nº) e, quando concluída, o
      cartão da venda com total/troco, `Imprimir cupom` e `Nova venda`;
    - ação principal `Iniciar nova venda (F2)` e link `Operação de caixa`;
    - **leitura rápida** (`#sale-quick-query`, foco automático ao entrar no modo
      livre para leitores de código de barras): ao submeter, a venda é iniciada e
      o produto é pesquisado — item único entra no carrinho, vários resultados
      abrem a lista no layout de venda; código vazio apenas avisa;
    - `F5` no modo livre foca a leitura rápida; `F3` orienta iniciar a venda
      (`Inicie uma nova venda (F2) para identificar o cliente`);
    - o painel `Consultar / cancelar venda` permanece visível abaixo da tela
      inicial;
  - lançamento de produtos por código, código de barras ou descrição
    (`GET /api/v1/pdv/venda/produtos`) com quantidade; item único entra direto,
    vários resultados aparecem para seleção; combos exibem os componentes;
    bloqueio de estoque no cliente quando `ESTOQUE_PERMITENEGATIVO <> 'S'`
    (`negativeStockAllowed = false` do lookup);
  - carrinho com sequência, quantidade, preço unitário, total e remoção de item
    (`TAG:2147`), com recálculo de subtotal/total;
  - acréscimo (`TAG:2148`) e desconto (`TAG:2149`), mutuamente exclusivos como
    no legado, com validação de desconto menor que o subtotal;
  - cliente: busca por código, nome ou CPF/CNPJ (`GET /api/v1/pdv/venda/clientes`),
    seleção, remoção e campo de CPF/CNPJ da venda;
  - pagamento em diálogo: formas ativas (`GET /api/v1/pdv/venda/lookups`)
    exibidas como **botões com as cores do cadastro de moedas** (`COR_BOTAO` e
    `COR_FONTE` convertidas em hexadecimal pela PDV API) e a tecla de atalho
    (`TECLA_ATALHO`) no próprio botão, com seleção pelo clique ou pelo atalho
    (`F2`–`F12` e `Ctrl+0`–`Ctrl+9`); ao selecionar a moeda o campo **Valor é
    preenchido automaticamente com o restante da venda** (ou com o total, quando
    nada foi pago ainda) e fica vazio quando a venda já está quitada ou para
    moedas de vale (que usam o valor do vale); NSU para cartões, parcelas para
    crédito, vale por código de barras/número (`GET /api/v1/pdv/venda/vale`),
    cálculo de pago/falta/troco, bloqueio de troco quando formas sem troco já
    quitam a venda e remoção de pagamentos;
  - finalização (`POST /api/v1/pdv/venda`) com mapeamento de erros
    (`INSUFFICIENT_STOCK`, `PRODUCT_INACTIVE`, `CASH_OPENED_ON_ANOTHER_MACHINE`,
    `FISCAL_EMISSION_REQUIRED`, `INCREASE_NOT_ALLOWED`, `DISCOUNT_NOT_ALLOWED`,
    etc.), cartão de sucesso com número/total/troco e impressão do cupom em nova
    janela (conteúdo escapado);
  - consulta/cancelamento pelo **número sequencial da venda no caixa aberto**
    (`GET /api/v1/pdv/venda/numero/{number}`, campo `Nº sequencial da venda no
    caixa aberto` já mostrando o caixa atual), com itens, pagamentos, status e
    cancelamento (`TAG:2144`, justificativa com no mínimo 15 caracteres,
    `POST /api/v1/pdv/venda/{id}/cancelar`); vendas com NFC-e emitida são
    recusadas pelo servidor (`SALE_HAS_FISCAL_DOCUMENT`); respostas de erro:
    `Venda nº N não encontrada no caixa aberto` (404) e `Não existe caixa aberto
    para este operador` (409 `CASH_NOT_OPEN`); após finalizar, o detalhe da
    venda é carregado pelo ID retornado em `POST /api/v1/pdv/venda`;
  - botão **`Limpar`** (`[data-action="clear-lookup"]`) no formulário de
    consulta/cancelamento: limpa o número digitado, o detalhe da venda, a
    mensagem de erro, fecha o diálogo de cancelamento, cancela a consulta em
    andamento (unsubscribe) e devolve o foco ao campo `#sale-lookup-id`; fica
    desabilitado quando não há conteúdo; o campo de consulta é controlado por
    `updateSaleQuery` e `clearSaleLookup`;
  - **teclas de atalho** (capturadas na fase de captura do `keydown` do
    `document` por `shared/shortcuts.ts`, funcionando mesmo com o foco em campos
    de entrada):
    - `/operations`: `F10` abre a venda (quando o perfil tem `TAG:2143` ou
      `TAG:2144`);
    - `/sale`: `F2` nova venda, `F3` foco na busca de cliente, `F5` foco na
      busca de produto, `F7` cancela o último item do carrinho (`TAG:2147`),
      `F8` foco na quantidade, `F10` abre o pagamento, `F11` cancela a venda em
      andamento (`TAG:2144`, com confirmação) e `F12` volta para `/operations`
      (bloqueado enquanto existe venda em andamento);
    - diálogo de pagamento: as teclas `TECLA_ATALHO` das moedas (`F2`–`F12` e
      `Ctrl+0`–`Ctrl+9`, com o dígito sem `Ctrl` como alternativa quando o foco
      não está em campo de texto), `F5` acréscimo (`TAG:2148`), `F6` desconto
      (`TAG:2149`), `F10` confirma o pagamento e `Esc` cancela o diálogo; com o
      diálogo aberto as teclas da tela de venda ficam bloqueadas.
- tela `/settings` (**configurações somente leitura**), acessível pelo link
  `Configurações` em `/operations` para perfis com `TAG:1015`
  (`Manutenção → Configurações do Sistema` no legado):
  - consome `GET /api/v1/pdv/configuracoes?machine=...` (o nome da máquina vem
    do `localStorage`, `agilium.pdv.machineName`);
  - resumo com máquina, quantidade de configurações preenchidas e de não
    configuradas, além do aviso de somente leitura (o id da empresa não é
    exibido na tela);
  - **áreas em abas** (`role="tablist"`, `[data-settings-tab]`): uma aba por
    grupo retornado pela API (`pdv`, `pre-venda`, `caixa`, `fiscal`,
    `entrega`, `email`, `certificado` e `machine` quando a máquina tem PDV
    associado), com a contagem de itens; a aba ativa exibe o respectivo painel
    (`role="tabpanel"`, `[data-settings-group]`) e as demais ficam ocultas
    (`hidden`); a seleção é preservada ao clicar em `Atualizar`, voltando à
    primeira aba quando o grupo selecionado deixa de existir;
  - cada item com rótulo amigável, tipo (`Texto`, `Número`, `Valor`,
    `Sim/Não`, `Opção`, `Status`, `Protegido`), descrição, chave (`CHAVE`) e
    valor já formatado (`Sim`/`Não`, `Saldo anterior`/`Saldo zerado`,
    `Produção`/`Homologação`, `Ativo`/`Inativo`, `Valor fixo`/`Por km de
    distância`);
  - **e-mail e certificado digital sem dados**: a API envia apenas um item de
    status por área (`MAIL_STATUS` e `CERTIFICADO_STATUS`, e `DSCAMINHO_CERT`
    no grupo `machine`), exibidos como `Configurado` ou `Não configurado`
    (este último com o estilo tracejado de não preenchido);
  - configurações não preenchidas aparecem tracejadas com `—`; nenhum campo ou
    botão de gravação é exibido (tela sem formulário de edição);
  - estados de carregando, sem permissão (`403`), erro com `Tentar novamente` e
    botão `Atualizar`.

Pendente: cupom em impressora térmica, NFC-e (emissão/cancelamento), gaveta,
balança, TEF, lista de vendas do turno e gravação de configurações (a tela é
somente leitura). O nome da máquina usado no `abrir caixa` fica guardado em
`localStorage` (`agilium.pdv.machineName`).

## Desenvolvimento

```bash
npm install
npm start        # ng serve em http://localhost:4201
npm test         # vitest (ng test --watch=false)
npm run build
```

O dev server roda na porta `4201` e o `proxy.conf.json` encaminha `/api/v1` para a
API PDV em `http://localhost:5154`. Suba a API antes:

```bash
cd C:\Agilium.Backend
dotnet run --project Agilium.PDV.API\Agilium.PDV.API.csproj --launch-profile http
```

A API PDV precisa da connection string legada (`AGILIUM_LEGACY_MYSQL_CONNECTION_STRING`
ou `ConnectionStrings:LegacyMySql`) e da chave JWT (`AGILIUM_JWT_SIGNING_KEY` ou
`Jwt:SigningKey`) para autenticar e operar; sem isso o login responde `503`.

## Estrutura

```
src/app/
  auth.models.ts | auth.service.ts | auth.interceptor.ts | auth.guard.ts
  app.ts/.html/.scss | app.config.ts | app.routes.ts
  pages/login-page.component.*
  operations/
    operator.models.ts | operator.service.ts
    operations-page.component.*
    operation-dialog.component.*
  sale/
    sale.models.ts | sale.service.ts
    sale-page.component.*
    payment-dialog.component.*
    cancel-sale-dialog.component.*
  settings/
    settings.models.ts | settings.service.ts
    settings-page.component.*
  shared/
    shortcuts.ts
  environments/environment.ts
```

Nenhum código do projeto Delphi legado é copiado para esta raiz.
