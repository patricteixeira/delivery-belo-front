# Constituição do frontend — Belô Café

Este documento define como o frontend deve ser pensado, construído e revisado. Ele
complementa `AGENTS.md`; não substitui instruções explícitas do responsável nem as
decisões de `docs/DECISOES.md`.

## 1. O que o frontend é hoje

Duas faces sobre os mesmos contratos do backend:

- **Painel administrativo** (`/administracao/{slug_unidade}/...`): sessão, fila de
  pedidos, cozinha (aceite e impressão automáticos da comanda Epson), disponibilidade
  do cardápio, cardápio com fotos, configuração de entrega, perfil público da casa,
  histórico com segunda via, financeiro e auditoria — cada tela conforme o papel
  (D-033, D-035 do workspace).
- **Site público** (`/`, `/{slug_unidade}`, `/{slug_unidade}/produto/{id}`,
  `/{slug_unidade}/carrinho`): entrada das casas, cardápio, detalhe com adicionais,
  carrinho com edição e sugestões (só BH); acompanhamento do pedido em
  `/{slug_unidade}/pedido/{codigo_publico}`; cliente recorrente em
  `/{slug_unidade}/identificar`.

**Checkout** (`/bh/finalizar`) existe só na homologação de BH: a página responde
`notFound()` fora de `NEXT_PUBLIC_AMBIENTE=homologacao` ou fora de `bh`, e o pagamento é
confirmado por simulação, sem cobrança (D-031). Em produção o checkout depende do
provedor Pix real, ainda não integrado.

A implantação atual é **só BH** (D-028): funcionalidades novas checam `slug_unidade ===
"bh"` e têm teste que impede sua exibição em SP. Continuam fora: pagamento real, cupons,
bot ou envio automático por WhatsApp e infraestrutura de produção. Não crie interface
fictícia para capacidade inexistente.

## 2. Autoridades e precedência

Em caso de divergência, prevalecem:

1. instrução explícita mais recente do responsável;
2. `../docs/DECISOES.md` do workspace (D-xxx) e `docs/DECISOES.md` deste repositório
   (D-FE-xxx);
3. contratos e testes publicados pelo backend;
4. este documento;
5. demais documentos do frontend.

O backend é a autoridade de autorização, transições, preços, disponibilidade e
validação. O frontend antecipa erros úteis, mas nunca substitui essas regras.

## 3. Linguagem do produto e do código

- Textos da interface, mensagens, documentação e comentários usam português brasileiro
  natural, com acentuação correta em UTF-8.
- Rotas próprias, módulos, componentes, funções, variáveis, campos e estados do domínio
  usam português claro, sem acentos ou cedilha nos identificadores.
- O mesmo conceito recebe o mesmo nome na API, nos tipos, na interface e nos testes.
- Nomes impostos por React, Next.js, TypeScript, HTTP ou bibliotecas preservam a forma
  convencional quando traduzi-los prejudicaria a interoperabilidade.

Exemplos: `slug_unidade`, `configuracao_entrega`, `alterar_estado_pedido`,
`GrupoAdicional` e `/administracao/{slug_unidade}/pedidos`.

## 4. Engenharia orientada por comportamento

Todo código de aplicação segue TDD:

1. **Red:** escrever um teste de comportamento observável e confirmar a falha correta;
2. **Green:** implementar o mínimo necessário para passar;
3. **Refactor:** melhorar nomes e estrutura com a suíte verde.

Correções começam com um teste que reproduz a falha. Testes não devem acoplar a
detalhes privados, snapshots extensos ou estrutura incidental de componentes.

A pirâmide adotada combina:

- testes unitários para regras puras e formatação;
- testes de componente e integração para formulários, permissões e estados de tela;
- MSW na fronteira HTTP (`src/testes/msw/`);
- E2E Playwright (`e2e/`) em celular, tablet retrato/paisagem e desktop, com axe nas
  rotas públicas.

O E2E sobe o Next e `e2e/servidor-api-falso.mjs`, porque o `page.route` não alcança
as chamadas feitas pelos Server Components. `e2e/django-real.spec.ts` só roda com
`TESTE_INTEGRADO_DJANGO=true`. `e2e-homologacao/` testa o ambiente online pelo workflow
manual "Homologação online".

**A estação é compartilhada** (`docs/VALIDACAO-LOCAL.md`): rode localmente só o recorte
da mudança e deixe `npm run verify` para o CI. Nunca rode build, Vitest, Playwright e
Docker em paralelo.

```bash
npm test -- src/dominios/cardapio-publico/apresentacao-produto.test.tsx
npx playwright test e2e/cardapio-publico.spec.ts --project=chromium-celular
npm run lint
npm run typecheck
```

## 5. Arquitetura

Next.js 16 com App Router, React 19, TypeScript estrito e Tailwind CSS 4. O Next 16 tem
APIs diferentes das conhecidas: consulte `node_modules/next/dist/docs/` antes de
escrever código (ver `AGENTS.md`). O código é organizado por domínio
(`src/dominios/<dominio>/`), com `src/infraestrutura/` para API, ambiente e consultas,
e não por uma coleção genérica de componentes.

**Painel** (cliente, tablet-first):

- TanStack Query administra somente estado remoto: sessão, pedidos, configuração,
  cardápio, financeiro e histórico.
- Estado navegável fica na URL: unidade, tela e filtros que precisam sobreviver a
  atualização ou compartilhamento.
- Estado efêmero local permanece no componente ou formulário.
- React Hook Form e Zod estruturam formulários e validam formatos de entrada/saída; as
  regras finais continuam no backend.

**Site público** (servidor, celular-first — D-FE-016):

- Entrada, cardápio e produto são Server Components que leem contratos públicos com
  `revalidate` de 60 s; leituras com `aberto_agora` não são cacheadas (D-FE-022).
  TanStack Query não entra no site público.
- `ORIGEM_API_SERVIDOR` é a origem usada pelo processo do Next, que difere da origem do
  navegador sob Docker. Não é um BFF: nenhuma sessão ou credencial passa pelo servidor.
- O detalhe de produto usa rota interceptada (`@sobreposicao/(.)produto`): sobreposição
  a partir do cardápio, página inteira em acesso direto.
- Todo nome de rota de topo vira slug reservado, porque segmentos estáticos vencem
  `[slug_unidade]`.
- O carrinho é a única ilha cliente: Context + `useReducer`, um por unidade, persistido
  em `localStorage` com envelope versionado; o estado inicial é vazio e a restauração
  ocorre após a montagem, para não quebrar a hidratação (D-FE-018). Zustand não é usado.

Não há biblioteca visual pronta. Primitivas acessíveis são construídas conforme a
necessidade real e os tokens próprios do Belô Café (tipografia Synapsis, D-FE-024).

A árvore, as fronteiras de módulos e as chaves de consulta estão em
`docs/ARQUITETURA.md`.

## 6. Sessão e CSRF

O painel não armazena token de autenticação. Todas as chamadas usam cookies do navegador
com `credentials: "include"`.

Fluxo obrigatório de entrada:

1. `GET /api/autenticacao/csrf/`;
2. ler o cookie `csrftoken`;
3. `POST /api/autenticacao/entrar/` com `X-CSRFToken`;
4. reler o token, pois o login o rotaciona;
5. `GET /api/autenticacao/sessao/` para hidratar usuário e unidades.

Toda mutação usa o CSRF mais recente. Uma resposta `NAO_AUTENTICADO` encerra o contexto
local e conduz à entrada; `SEM_PERMISSAO` preserva a sessão e explica a restrição.
Proteções visuais nunca substituem a autorização de cada endpoint.

## 7. Unidade como contexto explícito

Toda tela administrativa autenticada contém `slug_unidade` na URL. O mesmo valor faz
parte da chamada HTTP e da chave do TanStack Query. Trocar de unidade não pode reutilizar
dados da anterior.

Um usuário com uma unidade pode ser redirecionado diretamente. Com várias, escolhe uma
unidade ativa. Uma URL sem vínculo válido mostra a restrição e oferece retorno a uma
unidade autorizada; não tenta descobrir dados por força bruta.

## 8. Experiência operacional

O painel é uma ferramenta de trabalho, não um dashboard decorativo. Sua identidade deve
ser autoral e coerente com o Belô Café, mas cada escolha visual precisa melhorar leitura,
decisão ou continuidade.

- O pedido prioritário é legível sem abrir detalhes secundários.
- Estado nunca é comunicado apenas por cor.
- Ações críticas mostram consequência, progresso e resultado real do servidor.
- Falhas preservam o trabalho possível e oferecem recuperação explícita.
- Atualizações automáticas informam horário da última sincronização.
- Nenhuma transição crítica é apresentada como concluída antes da confirmação do
  backend.
- Tablet é o contexto operacional principal; celular e desktop continuam funcionais.
- A cozinha segue pagamento aprovado → aceite → comanda impressa → preparo (D-FE-033).
  O evento do navegador (`afterprint`) não comprova a saída física; o preparo só é
  liberado pelo registro no servidor. Ver `docs/IMPRESSAO.md` e `docs/OPERACAO-COZINHA.md`.

O site público é celular-first. Casa fechada bloqueia adicionar ao carrinho, com a
razão em texto (D-FE-021), mas preserva o carrinho já montado.

A especificação completa está em `docs/UX-PAINEL.md` e os critérios de acessibilidade
em `docs/ACESSIBILIDADE.md`.

## 9. Dados, cache e erros

- Valores monetários chegam e saem como strings decimais; não usar `number` como fonte
  de verdade para dinheiro.
- Respostas administrativas são `no-store`; o cache do TanStack Query é apenas memória
  efêmera da sessão da página.
- Chaves de consulta sempre incluem a unidade e filtros relevantes.
- O quadro de pedidos consulta a fila a cada 10 segundos enquanto visível e refaz a
  leitura ao recuperar foco ou conexão.
- Mutações invalidam somente os recursos afetados.
- Erros HTTP são normalizados para um tipo explícito com `codigo`, `mensagem`, `campos`
  e `status`, quando presentes.
- Não repetir automaticamente mutações. Leituras podem ter retentativa limitada em
  falhas transitórias; `401`, `403` e validações não entram em retry cego.

## 10. Segurança e privacidade

- Nunca guardar sessão, CSRF, nome, telefone, endereço ou payloads de pedidos em
  `localStorage`, `sessionStorage` ou IndexedDB. O carrinho guarda só identificadores,
  quantidades, adicionais e observação. O cliente recorrente é lembrado pelo servidor,
  com cookie opaco (D-032). `sessionStorage` guarda apenas chaves técnicas, como a
  tentativa de checkout e o identificador da estação de impressão.
- Nunca renderizar HTML fornecido por usuário sem uma necessidade aprovada e
  sanitização explícita.
- Não registrar credenciais, cookies, endereços, telefones ou respostas completas de
  pedidos em logs do navegador.
- Não codificar domínios finais antes da decisão de infraestrutura; a origem da API vem
  de ambiente validado. Só a homologação de BH existe (AWS, `../infra/`): a imagem é
  gerada pelo workflow manual "Imagem de homologação", com `NEXT_PUBLIC_ORIGEM_API` e
  `NEXT_PUBLIC_AMBIENTE=homologacao` fixados na compilação. Trocar o domínio exige uma
  imagem nova.
- Recurso exclusivo da homologação ou de BH também é bloqueado no backend. A checagem
  de `NEXT_PUBLIC_AMBIENTE` no frontend não é controle de segurança.
- Dependências entram com justificativa, lockfile e revisão de manutenção.

O modelo de ameaças e os gates de publicação estão em `docs/SEGURANCA.md`.

## 11. Qualidade de entrega

Uma fatia só está concluída quando:

- o teste falhou antes da implementação e a suíte ficou verde depois;
- tipagem, lint e build passam;
- os estados carregando, vazio, erro, sem permissão e sucesso foram tratados;
- teclado, foco, leitura sem cor e responsividade foram verificados;
- o contrato consumido corresponde ao backend real;
- documentação e README refletem a mudança;
- não há código morto, placeholder enganoso ou capacidade futura apresentada como
  pronta.

## 12. Evolução consciente

Decisões novas ou revisadas entram em `docs/DECISOES.md` com data, contexto e
consequência. Mudanças de contrato atualizam `docs/CONTRATOS-API.md`, testes de fronteira
e as telas consumidoras na mesma entrega.

O frontend pode evoluir, mas não por acúmulo acidental de dependências ou padrões. Cada
abstração deve provar que reduz repetição real, preserva intenção e torna o artefato mais
durável.
