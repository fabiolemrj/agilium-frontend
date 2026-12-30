# Agilium Frontend

Repositório dos aplicativos Angular da plataforma Agilium (fora da raiz Delphi).

## Projetos

- `agilium-manager` — gestão empresarial (Manager), consome a `Agilium.Manager.API`
  em `http://localhost:5179` (dev server em `http://localhost:4200`).
- `agilium-pdv` — frente de loja (PDV), consome a `Agilium.PDV.API` em
  `http://localhost:5154` (dev server em `http://localhost:4201`).

## agilium-pdv (estado atual)

Implementado: login do operador, shell autenticado, tela `/operations` (status do
turno/caixa e ações de abrir/fechar turno, abrir/fechar caixa, sangria e
suprimento) e tela `/sale` (lançamento de produtos, carrinho, acréscimo/desconto,
cliente, pagamento com troco/NSU/parcelas/vale, finalização com cupom e
consulta/cancelamento de venda). Detalhes em `agilium-pdv/README.md`.

## Como rodar

```bash
# API PDV (precisa da connection string legada e da chave JWT no ambiente)
cd C:\Agilium.Backend
dotnet run --project Agilium.PDV.API\Agilium.PDV.API.csproj --launch-profile http

# frontend PDV
cd C:\Agilium.Frontend\agilium-pdv
npm install
npm start        # http://localhost:4201
npm test
npm run build
```

Esta raiz não contém fontes do Delphi.
