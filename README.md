# Belô Café — frontend

Frontend do painel operacional do Belô Café. Este repositório é independente do
backend e consome os contratos HTTP publicados por `delivery-belo-back`.

## Estado atual

Em **31 de julho de 2026**, os marcos M0, M1, M2, M3, M4 e M5 estão implementados e
validados localmente:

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
- uma unidade encaminha diretamente para seu contexto e várias exigem escolha explícita;
- shell administrativo com unidade na URL e no cabeçalho, navegação filtrada por papel,
  troca deliberada e bloqueio de `slug` sem vínculo antes de montar o módulo;
- estados de ausência de vínculo e unidade não autorizada tratados sem encerrar a sessão;
- fila FIFO em três raias, com cartões baseados no snapshot imutável do pedido e
  detalhes de cliente, destino, itens, adicionais e valores;
- polling silencioso de 10 segundos apenas com aba visível e conexão ativa, atualização
  por foco/reconexão e leitura anterior preservada offline;
- transições `confirmado -> em_preparo -> pronto -> concluido` confirmadas pela API, sem
  atualização otimista nem retry automático;
- filtro de pedidos `criado`, sem confirmação manual de pagamento, e cancelamento com
  motivo restrito a gerente/administrador;
- conflito, expiração de sessão, erro, carregamento e estados vazios tratados de forma
  explícita;
- configuração de retirada, entrega, frete fixo, grátis ou por faixa e estimativas por
  unidade, com autorização de gestão, PATCH parcial e valores monetários textuais;
- faixas validadas e normalizadas em ordem crescente, rascunho preservado em falhas,
  aviso de saída e confirmação somente após resposta do backend;
- interface editorial e tátil validada em desktop e celular com axe;
- `69` testes Vitest e `14` execuções Playwright passando;
- auditoria npm sem vulnerabilidades conhecidas.

A rota `/administracao` retoma a sessão ou conduz a
`/administracao/entrar`. Com uma unidade, o destino é
`/administracao/{slug_unidade}/pedidos`; com várias, a pessoa escolhe o vínculo antes de
entrar no shell e operar a fila real da unidade. Gerentes e administradores também
configuram o atendimento em `/administracao/{slug_unidade}/configuracao-entrega`. O
próximo marco é **M6 — gestão administrativa do cardápio**.

O M5 foi validado localmente contra a fronteira HTTP determinística do contrato. O
aceite integrado com o processo Django real permanece pendente enquanto o ambiente
Docker local estiver indisponível.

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
│   │   ├── [slug_unidade]/
│   │   │   ├── configuracao-entrega/page.tsx
│   │   │   └── pedidos/page.tsx
│   │   ├── entrar/page.tsx
│   │   └── page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── dominios/autenticacao/
├── dominios/configuracao-entrega/
├── dominios/pedidos/
├── dominios/unidades/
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

Autenticação, fila administrativa, configuração de entrega, cardápio administrativo e
a integração CORS/CSRF local já estão no branch principal do backend. A
[PR #4 do backend](https://github.com/patricteixeira/delivery-belo-back/pull/4) foi
integrada e validada antes do início dos módulos operacionais.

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
