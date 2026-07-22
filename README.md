# Belô Café — frontend

Frontend do painel operacional do Belô Café. Este repositório é independente do
backend e usa os contratos HTTP publicados por `delivery-belo-back`.

## Estado atual

Em **22 de julho de 2026**, a fundação documental está consolidada e o código da
aplicação ainda não foi iniciado. Isso é intencional: o primeiro ciclo de implementação
começará por TDD sobre contratos e critérios de experiência já definidos.

O primeiro marco entregará somente o painel administrativo:

- autenticação por sessão e CSRF;
- seleção e contexto explícito da unidade;
- fila operacional de pedidos;
- configuração de retirada, entrega, frete e estimativas;
- gestão de categorias, produtos, grupos de adicionais e adicionais.

Checkout público, pagamento, histórico paginado, promoções, relatórios, impressão e
upload de fotos permanecem fora deste marco. Não existe Pix, pagamento na retirada nem
confirmação manual de pagamento.

## Contratos do backend

Autenticação e fila administrativa já estão publicadas no backend. Configuração de
entrega e cardápio administrativo estão concluídos na
[PR #4 do backend](https://github.com/patricteixeira/delivery-belo-back/pull/4) e são
contratos estáveis para a construção do painel, mas a integração do frontend deverá
confirmar que essa PR foi incorporada antes de declarar o marco concluído.

A matriz de rotas, permissões, cache e erros consumidos pelo frontend está em
[`docs/CONTRATOS-API.md`](docs/CONTRATOS-API.md).

## Stack decidida

- Next.js 16 com App Router;
- React e TypeScript em modo estrito;
- Tailwind CSS apoiado por tokens próprios em CSS;
- TanStack Query para estado remoto, polling e invalidação;
- React Hook Form e Zod para formulários e validação de fronteira;
- Vitest, React Testing Library, `user-event` e MSW;
- Playwright para fluxos ponta a ponta.

As versões exatas serão fixadas no primeiro commit executável, junto do lockfile. O
projeto adotará uma versão LTS do Node compatível com o Next.js 16, nunca uma versão
flutuante sem registro.

## Documentação

Comece pelo [`docs/README.md`](docs/README.md). Os documentos cobrem:

- decisões vigentes e limites de escopo;
- arquitetura e organização do código;
- contratos da API;
- especificação de UX do painel;
- segurança e privacidade;
- acessibilidade;
- estratégia de TDD e testes;
- mapa de execução por marcos.

## Desenvolvimento

Ainda não há `package.json`, servidor local ou comandos de aplicação. Não execute
`npm install` até o marco F1 do [`docs/MAPA-DE-EXECUCAO.md`](docs/MAPA-DE-EXECUCAO.md),
quando o scaffold e a suíte inicial serão criados pelo ciclo Red, Green, Refactor.

Quando a fundação executável existir, este README passará a registrar os comandos reais
de instalação, desenvolvimento, testes, análise estática, build e E2E. Comandos
hipotéticos não são tratados como documentação operacional.

## Regras de contribuição

- Ler `AGENTS.md`, `CLAUDE.md` e `docs/DECISOES.md` antes de alterar aplicação.
- Escrever primeiro um teste comportamental que falha pelo motivo esperado.
- Usar português brasileiro claro nos identificadores próprios do domínio.
- Manter a unidade explícita em rotas, chaves de consulta e chamadas administrativas.
- Atualizar código, testes, documentação e README na mesma mudança quando o contrato ou
  o comportamento mudar.
- Não criar abstrações, estados globais ou dependências sem necessidade observável.
