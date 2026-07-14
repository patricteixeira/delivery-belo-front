# belocafe-frontend

> **Decisões vigentes:** consulte [`docs/DECISOES.md`](docs/DECISOES.md) antes dos
> documentos de desenho recebidos. Cardápios são independentes por unidade e a
> integração de pagamento está adiada.

Frontend do **Belô Café** — cardápio público no celular e painel operacional da equipe
(unidades BH e SP). Consome a API do [`belocafe-backend`](../belocafe-backend).

O backend é a **única fonte de verdade**; este app **exibe e coleta**.

---

## Stack

- **Next.js** (App Router) · **TypeScript** · **Tailwind**
- **Zustand** (carrinho, com persistência em `localStorage`)
- **SWR** ou **React Query** (polling do board e do status de pagamento)
- Deploy: **Vercel**

---

## Início rápido (local)

Pré-requisitos: Node.js 20 LTS ou 22 (via `nvm` de preferência). Backend rodando em
`http://localhost:8000`.

```bash
npm install

cp .env.local.example .env.local
# NEXT_PUBLIC_API_URL=http://localhost:8000

npm run dev
```

Abra `http://localhost:3000/bh` (ou `/sp`). Desenvolva com o **DevTools em 390px** — o
tráfego é majoritariamente mobile.

---

## Estrutura

```
app/
├── [unit]/                 # cardápio público: /bh, /sp
│   ├── page.tsx            # listagem por categoria
│   ├── produto/[id]/       # produto com adicionais
│   └── checkout/           # dados do cliente + pagamento
├── pedido/[codigo]/        # acompanhamento público (sem login)
└── admin/                  # painel autenticado
    ├── login/
    ├── pedidos/            # board (+ [id]/imprimir para cupom 80mm)
    ├── cardapio/
    ├── promocoes/
    └── relatorios/
components/                 # UI reutilizável
lib/                        # cliente da API, tipos, helpers (CSRF, formatação)
```

---

## Variáveis de ambiente

| Variável | Observação |
|----------|------------|
| `NEXT_PUBLIC_API_URL` | base da API. **Público** (vai para o bundle). Nenhum segredo aqui. |

Tokens de gateway/Meta e credenciais vivem **só no backend** — nunca no frontend.

---

## Documentação

| Documento | Para quê |
|-----------|----------|
| [`AGENTS.md`](AGENTS.md) | Regras de trabalho e TDD obrigatório |
| [`docs/DECISOES.md`](docs/DECISOES.md) | Decisões vigentes que prevalecem sobre hipóteses anteriores |
| [`CLAUDE.md`](CLAUDE.md) | **Comece aqui.** Regras, estado, cliente da API, polling, impressão |
| [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) | Rotas, telas, data fetching, integração com a API |
| [`docs/SEGURANCA.md`](docs/SEGURANCA.md) | CSRF/cookies, segredos, XSS, fronteira de confiança |

---

## Princípios inegociáveis (resumo)

1. O frontend **não decide valor** — preço, disponibilidade, validade, frete e estado são
   do backend. Validação no cliente é UX, não segurança.
2. Nunca confirme pagamento pelo polling do navegador — só atualiza a tela.
3. Carrinho persiste, guarda a unidade e **limpa ao trocar de unidade**.
4. Chamadas autenticadas: `credentials: "include"` + header `X-CSRFToken`.
5. Nenhum segredo em `NEXT_PUBLIC_*`.
6. Polling (não WebSocket): board 10–15s, Pix 3–5s, acompanhamento ~15s (ADR-005).
7. Mobile-first (390px); `next/image` restrito ao R2.

Detalhes em [`CLAUDE.md`](CLAUDE.md).
