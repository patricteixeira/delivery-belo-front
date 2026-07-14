# Arquitetura — belocafe-frontend

Como o frontend é organizado: rotas, estado, cliente da API, data fetching e as telas que
o backend alimenta. Para **regras que se autoexecutam**, veja `../CLAUDE.md`; para
**segurança**, `SEGURANCA.md`.

> O frontend **exibe e coleta**. Toda decisão de valor (preço, disponibilidade, validade,
> frete, estado) é do backend. Aqui você renderiza o que a API informa e valida formato
> para dar feedback rápido.

---

## 1. Rotas

```
app/
├── [unit]/                 # cardápio público (/bh, /sp)
│   ├── page.tsx            # listagem por categoria (âncoras/abas + busca client-side)
│   ├── produto/[id]/       # produto: grupos de adicionais, preço recalculado na tela
│   └── checkout/           # nome, telefone, endereço, forma de pagamento
├── pedido/[codigo]/        # acompanhamento público (status em linha do tempo, polling)
└── admin/                  # painel autenticado
    ├── login/
    ├── pedidos/            # board (colunas por status, som, impressão)
    │   └── [id]/imprimir/  # layout de cupom 80mm (@media print)
    ├── cardapio/           # CRUD de categorias/produtos/adicionais, disponibilidade
    ├── promocoes/          # CRUD de cupons
    └── relatorios/         # vendas por período, itens, categoria, ticket médio
components/                 # UI reutilizável
lib/                        # cliente da API, tipos TS, helpers (CSRF, formatação)
```

- **`[unit]`** resolve o slug (`bh`/`sp`); slug inválido/inativo → o backend responde 404.
- **Público × autenticado:** tudo sob `/admin` exige sessão; o resto é aberto. A área
  admin **vive dentro deste projeto Next.js** (ADR-005) — não é um terceiro repo.

---

## 2. Estado

### 2.1 Carrinho (Zustand + `persist`)
- Estado global com Zustand; persistência em `localStorage` via middleware `persist`.
- Guarda também a **unidade** do carrinho; **limpa ao trocar de unidade** (`/bh` ↔ `/sp`).
- Item do carrinho:
  ```ts
  type ItemCarrinho = {
    product_id: number
    nome: string
    preco_unit: string        // Decimal como string; nunca number para dinheiro
    addons: { addon_id: number; nome: string; preco_delta: string }[]
    quantidade: number
  }
  ```
- O total exibido é **soma local para conferência**; o total real é recalculado no
  servidor no checkout.

### 2.2 Autenticação
- Sessão via cookie do backend (não há token guardado no cliente).
- `GET /api/auth/me` na entrada do painel → usuário + unidades + papel, para montar a UI
  (ex.: seletor de unidade para `admin_geral`). A autorização real é sempre do backend.

---

## 3. Cliente da API (`lib/`)

Centralize as chamadas num único módulo:

- Base em `NEXT_PUBLIC_API_URL`.
- Chamadas autenticadas: `credentials: "include"` + header `X-CSRFToken` (lido do cookie
  `csrftoken`).
- Tratamento de erro pelo envelope padrão:
  ```ts
  type ErroApi = { erro: { codigo: string; mensagem: string } }
  // codigo ∈ VALIDACAO | NAO_AUTENTICADO | SEM_PERMISSAO |
  //          NAO_ENCONTRADO | TRANSICAO_INVALIDA | CUPOM_INVALIDO
  ```
- Tipos TS espelham os contratos do backend (`docs/ARQUITETURA.md` §5 do repo backend).

**Dinheiro no frontend:** trate valores monetários como **string** (o backend usa
`Decimal`). Formate para exibição, mas não faça aritmética financeira que decida algo — a
soma local é só conferência visual.

---

## 4. Telas principais

### 4.1 Cardápio (`/[unit]`)
Consome `GET /api/{unit}/menu` (categorias + produtos disponíveis, preço vigente já
resolvido) e `GET /api/{unit}/info` (frete e prazo para exibir antes do checkout). Busca é
client-side sobre o payload. Cards com `next/image` apontando para o R2.

### 4.2 Produto (`/[unit]/produto/[id]`)
Consome `GET /api/{unit}/products/{id}`. Renderiza grupos respeitando
`min_select`/`max_select`: **radio** quando `min=1,max=1` (tamanho); **checkboxes com
limite** quando `max>1` (extras). Preço recalculado na tela conforme seleção — exibição.

### 4.3 Checkout (`/[unit]/checkout`)
Formulário: nome, telefone (com máscara), tipo de entrega. Se entrega → CEP com busca
automática no **ViaCEP** (`https://viacep.com.br/ws/{cep}/json/`) preenchendo
logradouro/bairro/cidade + número/complemento. Pagamento: Pix ou "na retirada". Ao
confirmar → `POST /api/{unit}/orders` → redireciona para `/pedido/{codigo_publico}`.
Erros de validação (`400`) mostram a mensagem para o cliente ajustar o carrinho.

### 4.4 Pagamento Pix (dentro do fluxo)
QR code + botão copiar (copia-e-cola) + contagem regressiva. Polling em
`GET /api/orders/{codigo}/payment` a cada 3–5s. Quando `aprovado` → segue para o
acompanhamento. Se expirar → oferecer "gerar novo Pix" (`POST /api/orders/{codigo}/payments`).

### 4.5 Acompanhamento (`/pedido/[codigo]`)
Status em linha do tempo (recebido → confirmado → em preparo → pronto), polling ~15s. É o
**canal primário** de confirmação para o cliente (o WhatsApp é reforço). Sem login — o
`codigo` é a credencial.

### 4.6 Board (`/admin/pedidos`)
Consome `GET /api/admin/orders?status=&unit=`, polling 10–15s. Colunas por status; cartões
com `numero` (`BH-042`), horário, itens, tipo de entrega, total. Botão de ação principal
por coluna (`PATCH /api/admin/orders/{id}/status`) + cancelar com motivo. **Som de pedido
novo** (comparar ids; botão "ativar som" no primeiro acesso). **Impressão** abre o layout
de cupom.

### 4.7 Cardápio / Cupons / Relatórios (`/admin`)
CRUD sobre os endpoints `/api/admin/...`. No cardápio, priorize: **disponibilidade em 1
clique** ("esgotado") → editar preço → CRUD completo. Relatórios: seletor de período +
cartões de resumo + tabela + gráfico simples (Recharts). Sem dashboards elaborados.

---

## 5. Data fetching e polling (ADR-005)

Polling em vez de WebSocket — simples e imbatível neste porte (130 pedidos/dia). SWR ou
React Query com `refreshInterval`:

| Tela | Intervalo |
|------|-----------|
| Board | 10–15s |
| Status do Pix | 3–5s |
| Acompanhamento público | ~15s |

Sempre trate **estado vazio** e **erro de rede** ("reconectando…" em vez de quebrar).

---

## 6. Impressão de cupom

Rota `/admin/pedidos/{id}/imprimir` com layout dedicado: CSS `@media print`, largura
**80mm**, fonte monoespaçada, itens + adicionais + observações + total + endereço. Chama
`window.print()`. A impressora térmica instalada como impressora do sistema faz o resto
(Chrome em modo kiosk-printing imprime sem diálogo, se a cliente quiser). **O pedido nunca
depende da impressão** — o cupom é projeção do banco.

---

## 7. Mobile-first e imagens

- Desenvolva em **390px**. Alvo Lighthouse mobile ≥ 85 na listagem.
- `next/image` com `remotePatterns` apontando para o domínio público do R2.
- Nenhuma tela do painel quebra em tablet.
