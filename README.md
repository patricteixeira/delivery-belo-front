# Belô Café — frontend

Frontend do painel operacional do Belô Café. Este repositório é independente do
backend e consome os contratos HTTP publicados por `delivery-belo-back`.

## Estado atual

Em **22 de julho de 2026**, os marcos M0, M1 e M2 estão implementados e validados
localmente:

- documentação de produto e engenharia consolidada;
- Next.js 16 com App Router, React e TypeScript estrito;
- Node.js 24 LTS e npm fixados;
- linguagem visual inicial e tokens próprios;
- Vitest, Testing Library, MSW, Playwright e axe configurados;
- lint, tipagem, testes, build, E2E e CI disponíveis;
- origem da API validada por ambiente;
- cliente HTTP com `credentials: "include"`, erro normalizado, cancelamento e CSRF
  corrente em toda mutação;
- entrada por sessão Django, preparação e rotação de CSRF, consulta da sessão e saída
  confirmada;
- cache remoto somente em memória, sem retry de mutações e com limpeza em expiração ou
  logout;
- fluxo real de entrar, recarregar e sair comprovado contra o backend local;
- interface editorial e tátil da entrada validada em desktop e celular com axe;
- auditoria npm sem vulnerabilidades conhecidas.

A rota `/administracao` retoma a sessão ou conduz a
`/administracao/entrar`. A página autenticada apresenta o usuário e os vínculos reais,
sem simular módulos ainda ausentes. O próximo marco é **M3 — shell administrativo e
contexto de unidade**; pedidos, entrega e cardápio ainda não estão disponíveis na
interface.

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
`/administracao`. Frontend e API devem usar a mesma família de host durante o teste de
cookies: `localhost` com `localhost` ou `127.0.0.1` com `127.0.0.1`.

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
│   ├── administracao/
│   │   ├── entrar/page.tsx
│   │   └── page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── dominios/autenticacao/
├── infraestrutura/
│   ├── ambiente/
│   ├── api/
│   └── consultas/
├── provedores/
└── testes/msw/
e2e/
.github/workflows/qualidade.yml
```

TanStack Query, React Hook Form, Zod e seu adaptador de formulário entraram somente no
M2, quando passaram a sustentar sessão e entrada reais. Novos diretórios de domínio
continuam sendo criados apenas pela primeira fatia que os exigir.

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
