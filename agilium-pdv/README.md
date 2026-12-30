# Agilium PDV

Frontend Angular 22 da frente de loja do Agilium, consumindo a `Agilium.PDV.API`.

## Estado atual

Primeira fatia entregue (fora do projeto Delphi):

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
  - diálogos para máquina do caixa, observações de fechamento, sangria final e movimentos.

Pendente: tela de venda (itens, acréscimo/desconto, cliente, pagamento, impressão),
consulta/cancelamento de venda e cupom. O nome da máquina usado no `abrir caixa`
fica guardado em `localStorage` (`agilium.pdv.machineName`).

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
  environments/environment.ts
```

Nenhum código do projeto Delphi legado é copiado para esta raiz.
