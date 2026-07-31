# Decisões vigentes do frontend

Registro das decisões que orientam a implementação. Este documento prevalece sobre
rascunhos anteriores do frontend.

## D-FE-001 — Primeiro marco é o painel administrativo

**Status:** decidida em 22 de julho de 2026.

O primeiro marco cobre autenticação, contexto de unidade, fila operacional,
configuração de entrega e gestão do cardápio. Site público, carrinho, checkout,
pagamento, promoções, relatórios, impressão, histórico completo e upload de fotos ficam
fora deste marco.

## D-FE-002 — Cardápio e operação são isolados por unidade

**Status:** herdada e confirmada em 22 de julho de 2026.

Cada unidade possui cardápio, configurações e pedidos próprios. O `slug_unidade` aparece
na URL do painel, na rota da API e na chave de consulta. Dados de uma unidade nunca são
reutilizados como fallback de outra.

## D-FE-003 — Pagamento é online e futuro

**Status:** herdada e confirmada em 22 de julho de 2026.

Não existe pagamento na retirada, Pix provisório, confirmação manual ou interface que
simule compra concluída. A futura fase de pagamento terá decisão e contratos próprios.
O painel não pode executar `criado -> confirmado`.

## D-FE-004 — Backend é autoridade de domínio e autorização

**Status:** decidida em 22 de julho de 2026.

O frontend melhora compreensão e previne entradas evidentemente inválidas, mas o
backend decide permissões, transições, disponibilidade, relações e cálculos. Valores
monetários atravessam a fronteira como strings decimais.

## D-FE-005 — Sessão Django e CSRF, sem token persistido

**Status:** decidida e implementada no M2 em 22 de julho de 2026.

Todas as chamadas usam `credentials: "include"`. Login e mutações enviam o cookie
`csrftoken` no cabeçalho `X-CSRFToken`. A sessão permanece em cookie HttpOnly; não se
usa JWT nem armazenamento persistente do navegador.

## D-FE-006 — Next.js App Router com TypeScript estrito

**Status:** decidida e implementada no M1 em 22 de julho de 2026.

A fundação usa Node.js 24.14.1, npm 11.11.0, Next.js 16.2.11, React 19.2.8, App Router e
TypeScript 6.0.3 em modo estrito. Tailwind CSS acelera composição, mas tokens e
primitivas visuais são próprios; não haverá kit visual genérico. Versões resolvidas
estão fixadas no lockfile e dependências futuras entram somente no primeiro uso.

## D-FE-007 — TanStack Query administra estado remoto

**Status:** decidida e aplicada à sessão, fila, entrega e cardápio até o M6.

Sessão, fila, configuração e cardápio usam TanStack Query. Chaves incluem unidade e
filtros. O quadro consulta a fila a cada 10 segundos na aba visível, refaz a leitura ao
recuperar foco ou conexão e informa a última sincronização.

Zustand não entra no primeiro marco: a URL resolve estado navegável, formulários
resolvem rascunhos e componentes resolvem estado efêmero. Um futuro carrinho público
exigirá decisão separada.

## D-FE-008 — Formulários explícitos, sem duplicar a autoridade

**Status:** decidida e aplicada à entrada, entrega e cardápio até o M6.

React Hook Form organiza formulários e Zod valida formatos de fronteira. Regras
replicadas por usabilidade não são tratadas como segurança e devem refletir o contrato do
backend. Erros de campo retornados pela API permanecem visíveis junto ao controle.

## D-FE-009 — TDD em quatro níveis de evidência

**Status:** herdada e detalhada em 22 de julho de 2026.

Toda fatia começa em Red e passa por Green e Refactor. A evidência combina:

- funções puras;
- componentes e integrações com Vitest e Testing Library;
- fronteira HTTP com MSW;
- fluxos reais de navegador com Playwright.

Cobertura percentual é sinal auxiliar, não substituto de cenários comportamentais.

## D-FE-010 — Sucesso crítico só existe após resposta do servidor

**Status:** decidida e aplicada à fila, entrega e cardápio até o M6.

Transições de pedidos, alterações de entrega e mutações de cardápio não mostram sucesso
otimista. A ação entra em progresso, aguarda a resposta, invalida o recurso correto e
preserva uma recuperação explícita quando falha. Mutações não recebem retry automático.

## D-FE-011 — Painel tablet-first e responsivo

**Status:** decidida em 22 de julho de 2026.

O contexto primário é um tablet ou monitor no balcão, sem abandonar celular ou desktop.
O quadro preserva prioridade e ações em largura reduzida; nenhuma função depende de
hover, precisão de mouse ou cor isolada.

## D-FE-012 — WCAG 2.2 nível AA como alvo

**Status:** decidida em 22 de julho de 2026.

Semântica, teclado, foco, contraste, ampliação, alvos de toque, mensagens de erro e
atualizações dinâmicas são critérios de aceite. Automação ajuda a encontrar falhas, mas
verificação manual continua obrigatória.

## D-FE-013 — Identidade visual sem template de dashboard

**Status:** decidida e validada na entrada do M2 e na fila do M4 em 22 de julho de 2026.

O painel deve comunicar a identidade do Belô Café com tipografia, ritmo, cor e materiais
próprios, sem reproduzir dashboards SaaS genéricos. Autoria visual não pode competir com
legibilidade operacional. A entrada confirmou uma direção editorial e tátil com
contraste quente, tipografia própria e materialidade contida; a fila evoluiu esses
tokens como trilho de comandas, com três raias responsivas e ações textuais explícitas.

## D-FE-014 — Integração do contrato é confirmada antes do consumo

**Status:** decidida e confirmada em 22 de julho de 2026.

Configuração de entrega e cardápio administrativo só avançam para aceite integrado após
o contrato correspondente estar no branch principal do backend. A PR #4 foi integrada e
ficou verde antes do M3. M5 e M6 foram comprovados contra uma fronteira HTTP
determinística fiel a esses contratos e repetidos contra o processo Django real em 31
de julho de 2026. Os aceites humanos e de infraestrutura seguem como gates do M7.

## D-FE-015 — Infraestrutura e domínios finais permanecem abertos

**Status:** decidida em 22 de julho de 2026.

A origem da API será configurada por ambiente. Não se fixa `app.belocafe.com.br`,
`api.belocafe.com.br`, CORS ou política de cookies como se produção já estivesse
decidida. Esses itens entram no gate de publicação quando a infraestrutura for definida.
