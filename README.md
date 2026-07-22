# Belô Café — frontend

Frontend do painel operacional do Belô Café. Este repositório é independente do
backend e consome os contratos HTTP publicados por `delivery-belo-back`.

## Estado atual

Em **22 de julho de 2026**, os marcos M0 e M1 estão implementados:

- documentação de produto e engenharia consolidada;
- Next.js 16 com App Router, React e TypeScript estrito;
- Node.js 24 LTS e npm fixados;
- linguagem visual inicial e tokens próprios;
- Vitest, Testing Library, MSW, Playwright e axe configurados;
- lint, tipagem, testes, build, E2E e CI disponíveis;
- origem da API validada por ambiente;
- auditoria npm sem vulnerabilidades conhecidas.

A rota `/administracao` mostra somente o estado honesto da fundação. Login, sessão,
unidade, pedidos, entrega e cardápio ainda não estão disponíveis na interface. O próximo
marco é **M2 — cliente HTTP, CSRF e sessão**.

Checkout público, pagamento, histórico paginado, promoções, relatórios, impressão e
upload de fotos permanecem fora do primeiro produto. Não existe Pix, pagamento na
retirada nem confirmação manual de pagamento.

## Requisitos

- Node.js `24.14.1`;
- npm `11.11.0`.

Com `nvm`:

```powershell
nvm use
npm ci
Copy-Item .env.example .env.local
npm run dev
```

A aplicação local abre em `http://localhost:3000` e redireciona a raiz para
`/administracao`.

## Ambiente

```dotenv
NEXT_PUBLIC_ORIGEM_API=http://localhost:8000
```

O valor aceita somente uma origem HTTP/HTTPS, sem credenciais, caminho, query ou
fragmento. Segredos nunca usam prefixo `NEXT_PUBLIC_`.

## Comandos verificados

| Comando | Finalidade |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run lint` | ESLint com regras do Next.js e TypeScript |
| `npm run typecheck` | TypeScript sem emissão |
| `npm test` | testes Vitest em execução única |
| `npm run test:watch` | Vitest em modo interativo |
| `npm run build` | build de produção |
| `npm run test:e2e` | Playwright em desktop e celular |
| `npm run verify` | todos os gates locais em sequência |

O Playwright instala o Chromium com:

```powershell
npx playwright install chromium
```

## Estrutura executável

```text
src/
├── app/
│   ├── administracao/page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── infraestrutura/ambiente/
└── testes/msw/
e2e/
.github/workflows/qualidade.yml
```

Novos diretórios de domínio serão criados somente quando a primeira fatia exigir.
TanStack Query, React Hook Form e Zod estão decididos para os marcos correspondentes,
mas não foram instalados antes do uso real.

## Contratos do backend

Autenticação e fila administrativa já estão no branch principal do backend.
Configuração de entrega e cardápio administrativo estão concluídos na
[PR #4 do backend](https://github.com/patricteixeira/delivery-belo-back/pull/4); o aceite
desses módulos no frontend exige confirmar sua integração.

A matriz de rotas, permissões, cache e erros está em
[`docs/CONTRATOS-API.md`](docs/CONTRATOS-API.md).

## Documentação

Comece pelo [`docs/README.md`](docs/README.md). O mapa executável está em
[`docs/MAPA-DE-EXECUCAO.md`](docs/MAPA-DE-EXECUCAO.md).

## Contribuição

- Ler `AGENTS.md`, `CLAUDE.md` e `docs/DECISOES.md`.
- Escrever primeiro um teste que falha pelo motivo esperado.
- Usar português brasileiro claro nos identificadores próprios.
- Manter a unidade explícita em rota, chave de consulta e chamada administrativa.
- Atualizar código, testes, documentação e README na mesma mudança.
- Não criar capacidade futura, estado global ou dependência sem necessidade observável.
