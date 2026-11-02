# Belô Café — frontend

Frontend do Belô Café: o painel operacional e o site público. Este repositório é
independente do backend e consome os contratos HTTP publicados por `delivery-belo-back`.

A tipografia do site e do painel usa a entrega Synapsis de **6 de setembro de 2026**,
com os sete pesos estáticos originais. Origem, versões, pesos e regeneração dos WOFF2
estão em [`docs/TIPOGRAFIA.md`](docs/TIPOGRAFIA.md).

**Estado em 02/11/2026:** BH tem checkout integrado na homologação AWS com Pix falso,
acompanhamento e botão "Receber no WhatsApp". O backend está no canal Meta e uma
saudação real foi confirmada no aparelho. A logo original foi aplicada ao perfil
do número; não depende de alteração no site. Avisos reais de pedidos e coexistência
ainda exigem aceite. [WhatsApp: interface e limites](docs/WHATSAPP.md).

## Site público

Em **21 de setembro de 2026**, BH recebe acompanhamento de pedidos existentes em
`/bh/pedido/{codigo_publico}`, com estados reais, recuperação de falhas e atualização
automática controlada. O checkout foi acrescentado depois, na homologação de 25/09;
os avisos com link estão implementados, ainda sem aceite de entrega real por pedido.
[Contrato e limites](docs/ACOMPANHAMENTO-PUBLICO.md).

Em **9 de setembro de 2026**, a entrega consolidada na `main` acrescenta até
três complementos contextuais no carrinho de **BH**, conferindo preço e expediente
antes de incluir. Há cobertura dos 151 produtos BH e de 11.476 combinações de dois
itens. SP está fora da implantação atual e não exibe a seção. Regras, evidências e
limites: [SUGESTOES-CARRINHO.md](docs/SUGESTOES-CARRINHO.md).

O cardápio de BH também foi atualizado com o LiveMenu: 13 fotos baixadas, textos
corrigidos, volumes e fichas, preços mínimos e bloqueio de venda avulsa. Evidências:
[ATUALIZACAO-LIVEMENU-BH.md](docs/ATUALIZACAO-LIVEMENU-BH.md).

Em **16 de agosto de 2026** entrou o primeiro incremento voltado ao cliente final:

```text
/                                       entrada editorial das duas casas
/{slug_unidade}                         cardápio da unidade
/{slug_unidade}/produto/{produto_id}    produto com grupos de adicionais
/{slug_unidade}/carrinho                carrinho
```

`/bh` e `/sp` funcionam como links diretos. O detalhe de produto abre como sobreposição
quando navegado a partir do cardápio e como página inteira em acesso direto ou recarga —
a URL é a mesma nos dois casos.

O incremento inicial foi renderizado no servidor para leitura pública anônima, com
o carrinho como ilha cliente. O acompanhamento acrescenta uma consulta no navegador
e uma variante da API que confere a unidade do pedido.

**Checkout atual:** `/bh/finalizar` conclui uma compra de homologação com Pix falso
(D-031), encaminhando ao acompanhamento. A restrição original da D-008 valia para
o incremento inicial; pagamento comercial permanece bloqueado até o provedor real.
[Operação da homologação](docs/HOMOLOGACAO.md).

As fotos do cardápio publicado das casas vivem em `public/cardapio/<unidade>/`, servidas
como estático, e `NEXT_PUBLIC_BASE_FOTOS=/cardapio` liga o seam. `Produto.chave_foto`
guarda a chave relativa (`bh/espresso.webp`). Nem todo item tem foto: quem não tem
mantém o slot de proporção fixa com o vazio desenhado, que continua sendo o
comportamento quando a variável está ausente.

Endereço, expediente e a lista de casas vêm da API. Cada casa mostra se está aberta e,
quando fechada, quando reabre — e **casa fechada impede adicionar ao carrinho**, com a
razão em texto. O carrinho já montado permanece intacto.

O painel ganhou a tela `/administracao/{slug_unidade}/perfil-publico`, onde gerentes e
administradores editam endereço e expediente.

## Estado atual

O menu **Histórico** consulta pedidos de todos os estados, com filtros, paginação,
detalhes e segunda via identificada para a Epson. Veja [HISTORICO-PEDIDOS.md](docs/HISTORICO-PEDIDOS.md).

Em 6 de setembro de 2026 foi implementado o **Financeiro** administrativo, conectado
às consultas do Django: vendas por período/unidade, ticket, evolução diária,
produtos/categorias, estornos e comparação entre unidades autorizadas. A entrega
funciona com os registros locais, sem integrar o provedor de pagamento.
Atalhos de dia, semana, mês, bimestre, trimestre, semestre e ano consultam do início
do período atual até hoje; também há intervalo personalizado e seleção salva na URL.
Veja [`docs/FINANCEIRO.md`](docs/FINANCEIRO.md) para uso, regras e testes.

Em **31 de julho de 2026**, os marcos M0, M1, M2, M3, M4, M5 e M6 estão implementados e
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
- cardápio administrativo integral em hierarquia categoria → produto → grupo →
  adicional, inclusive itens inativos e indisponíveis;
- filtros de operação e indisponibilidade, CRUD contextual dos quatro recursos,
  relações limitadas à unidade e disponibilidade rápida sem atualização otimista;
- dinheiro preservado como string decimal, grupos validados, `RECURSO_EM_USO` explicado,
  exclusões confirmadas e nenhuma promessa de upload de foto;
- interface editorial e tátil validada em desktop e celular com axe;
- `91` testes Vitest e `32` execuções Playwright passando nos quatro viewports do M7,
  além de um aceite opt-in contra o Django/PostgreSQL reais;
- auditoria completa, incluindo dependências de desenvolvimento, sem vulnerabilidades
  conhecidas em 16 de agosto de 2026.

A rota `/administracao` retoma a sessão ou conduz a
`/administracao/entrar`. Com uma unidade, o destino é
`/administracao/{slug_unidade}/pedidos`; com várias, a pessoa escolhe o vínculo antes de
entrar no shell e operar a fila real da unidade. Gerentes e administradores também
configuram o atendimento em `/administracao/{slug_unidade}/configuracao-entrega` e o
acervo em `/administracao/{slug_unidade}/cardapio`. O **M7 — endurecimento e aceite
integrado** está em aceite final, com os gates automatizados concluídos.

M5 e M6 foram validados contra fronteiras HTTP determinísticas e repetidos em um fluxo
Playwright opt-in contra a aplicação Next.js, a API Django, PostgreSQL e Redis reais. O
aceite humano de leitor de tela, alto contraste e zoom permanece pendente. Em 16 de
agosto de 2026, o engine preso do Docker Desktop foi recuperado e o aceite opt-in voltou
a passar contra Django, PostgreSQL e Redis reais; os dados efêmeros foram removidos.

Checkout público, pagamento, histórico paginado, promoções, relatórios e
upload de fotos permanecem fora do primeiro produto. Não existe Pix, pagamento na
retirada nem confirmação manual de pagamento.

A fila segue pagamento aprovado → aceite automático → impressão automática → preparo,
com aceite manual configurável e comanda
automática na estação `/administracao/bh/cozinha`, além de reimpressão dos pedidos em
operação. Epson é a marca confirmada; TM-T20X é a referência
do requisito. Saída sem diálogo e corte dependem da configuração da estação e do driver.
Instalação e aceite físico: [`docs/IMPRESSAO.md`](docs/IMPRESSAO.md).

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
# Opcional. Origem usada pelos componentes de servidor do site público.
# Recai sobre NEXT_PUBLIC_ORIGEM_API quando ausente.
ORIGEM_API_SERVIDOR=http://localhost:8000
# Base pública das fotos de produto. Aponta para public/cardapio/, servido pelo
# próprio Next. Ausente, o cardápio renderiza o slot vazio desenhado.
NEXT_PUBLIC_BASE_FOTOS=/cardapio
```

`NEXT_PUBLIC_ORIGEM_API` e `ORIGEM_API_SERVIDOR` aceitam somente uma origem HTTP/HTTPS,
sem credenciais, caminho, query ou fragmento. `NEXT_PUBLIC_BASE_FOTOS` aceita também um
caminho relativo, que é o caso enquanto as fotos são servidas pelo próprio Next.
Segredos nunca usam prefixo `NEXT_PUBLIC_`.

`ORIGEM_API_SERVIDOR` existe porque, sob Docker, o endereço da API alcançável pelo
processo do Next difere do endereço alcançável pelo navegador.

## Comandos verificados

| Comando | Finalidade |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run lint` | ESLint com regras do Next.js e TypeScript |
| `npm run typecheck` | TypeScript sem emissão |
| `npm test` | testes Vitest em execução única |
| `npm run test:watch` | Vitest em modo interativo |
| `npm run build` | build de produção |
| `npm run test:e2e` | Playwright em celular, tablets e desktop |
| `npm run verify` | todos os gates locais em sequência |

O E2E sobe dois servidores: a aplicação Next e `e2e/servidor-api-falso.mjs`. O segundo
existe porque as rotas públicas são renderizadas no servidor, e o `page.route` do
Playwright não alcança requisições que saem do processo do Next em vez do navegador.

O Playwright instala o Chromium com:

```powershell
npx playwright install chromium
```

## Estrutura executável

```text
src/
├── app/
│   ├── (publico)/
│   │   ├── [slug_unidade]/
│   │   │   ├── @sobreposicao/(.)produto/[produto_id]/page.tsx
│   │   │   ├── carrinho/page.tsx
│   │   │   ├── produto/[produto_id]/page.tsx
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── publico.css
│   ├── administracao/
│   │   ├── [slug_unidade]/
│   │   │   ├── cardapio/page.tsx
│   │   │   ├── configuracao-entrega/page.tsx
│   │   │   └── pedidos/page.tsx
│   │   ├── entrar/page.tsx
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── globals.css
│   └── layout.tsx
├── dominios/autenticacao/
├── dominios/cardapio/
├── dominios/cardapio-publico/
├── dominios/carrinho/
├── dominios/configuracao-entrega/
├── dominios/dinheiro/
├── dominios/pedidos/
├── dominios/unidades/
├── dominios/unidades-publicas/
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

Validação na estação compartilhada: [limites de recursos e CI](docs/VALIDACAO-LOCAL.md).
