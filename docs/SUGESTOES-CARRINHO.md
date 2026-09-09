# Sugestões contextuais no carrinho

**Estado:** implementadas e validadas localmente em 09/09/2026 na branch
`new/sugestoes-carrinho`, ainda sem publicação ou merge desta fatia.

O carrinho preenchido de uma casa aberta oferece **Adicionar mais alguma coisa?**
antes do subtotal. Exibe até três produtos com foto quando disponível, nome, preço
e ação explícita. Não usa histórico de compras nem afirma que outros clientes
compraram aquela combinação.

## Como as combinações são escolhidas

| Contexto prioritário | Famílias preferidas, em ordem |
|---|---|
| Refeição | Refrigerante, suco, doce; água e café como alternativas |
| Lanche | Café, suco, doce; água e refrigerante como alternativas |
| Café | Lanche, doce, água |
| Doce | Café, água, lanche |
| Apenas bebida fria | Lanche, doce, café |
| Contexto desconhecido | Não sugere |

As regras normalizam acentos e caixa para reconhecer categorias e nomes do catálogo
atual. Refeição tem precedência sobre lanche, café, doce e bebida quando coexistem.
A curadoria favorece itens como Coca Cola, suco de laranja, brigadeiros, espresso e
pão de queijo, sem fixar IDs ou preços. Dentro das alternativas, preserva uma ordem
determinística. Não há sorteio, dependência nova ou chamada a serviço de recomendação.

Produtos já no carrinho, fora do catálogo público atual ou com preço-base não
positivo são excluídos. Empório, álcool e itens identificados como opções/adicionais
não são sugeridos. Famílias já representadas são retiradas; refrigerante, suco ou
água existentes retiram as três famílias de bebida fria da oferta. Primeiro se
diversificam famílias, depois se completam vagas com alternativas elegíveis.
Se não houver três opções pertinentes, aparecem menos opções.

Essa curadoria é conservadora e depende dos nomes/categorias reconhecidos. Uma nova
categoria editorial pode exigir ajuste nas regras e teste de comportamento.

### Conferência com o catálogo versionado

Execução direta da função sobre `cardapio_belo_cafe.json` em 09/09/2026:

| Unidade e produto no pedido | Sugestões obtidas |
|---|---|
| BH — Galinhada Belô | Coca Cola R$ 10,00; suco de laranja R$ 16,00; brigadeiros da casa R$ 9,00 |
| BH — Espresso | Pão de queijo R$ 7,00; brigadeiros da casa R$ 9,00; água sem gás R$ 9,00 |
| BH — Brigadeiros da casa | Espresso R$ 10,00; água sem gás R$ 9,00; pão de queijo R$ 7,00 |
| SP — Pão de queijo | Espresso R$ 10,00; suco de laranja R$ 21,00; bolo da Ju R$ 36,00 |

São valores do arquivo versionado, não uma consulta ao banco em execução ou garantia
de preço futuro. A auditoria separada do LiveMenu não foi aplicada ao catálogo nesta
fatia. O iFood foi usado como referência de interação, sem importar seus preços.

## Inclusão e estados de falha

1. O clique bloqueia inclusões repetidas enquanto consulta produto e informações da
   unidade, em paralelo e com `cache: "no-store"`.
2. Produto inexistente/indisponível, casa fechada ou falha de consulta preservam o
   pedido e produzem uma mensagem. Falha transitória permite tentativa manual.
3. Qualquer grupo de opções, inclusive opcional, encaminha para **Escolher opções**
   no detalhe. Nenhuma escolha é feita em nome do cliente.
4. Mudança de preço atualiza a oferta e exige outro clique para inclusão. O valor
   anterior não é aceito silenciosamente.
5. Produto simples inclui uma unidade usando nome e preço recém-consultados. O
   subtotal considera essa conferência. Uma leitura posterior do catálogo substitui
   a conferência anterior e volta a sinalizar divergências quando necessário.
6. Inclusão atualiza as sugestões e move o foco para o anúncio de resultado, porque
   o botão acionado deixa a lista. Esvaziar o carrinho durante a consulta cancela
   a operação, sem repor itens após a resposta.

A página do carrinho lê o catálogo sem cache. A navegação comum de cardápio/detalhe
mantém a revalidação de 60 segundos. Não há polling de sugestões. Uma consulta antes
da inclusão reduz desatualização, mas não reserva estoque nem substitui a validação
do backend na futura criação do pedido.

## Acessibilidade e apresentação

A seção tem nome acessível; cada opção identifica o produto e sua ação. Mensagens
usam `role="status"`, foco após inclusão e texto para explicar bloqueios. O layout
usa as fotos, tokens e tipografia existentes, com alvos de pelo menos 44 px.
Em celular as opções ocupam linhas; em telas maiores, três colunas. A oferta não
abre modal, não adiciona automaticamente e não impede continuar a navegação.

## Código e testes

- `src/dominios/carrinho/sugerir-complementos.ts`: classificação e seleção puras.
- `src/dominios/carrinho/sugestoes-carrinho.tsx`: oferta, consulta e inclusão.
- `src/dominios/carrinho/painel-carrinho.tsx`: integração e conferência dos valores.
- `src/dominios/cardapio-publico/api-cardapio-publico.ts`: leitura fresca do carrinho.
- `e2e/sugestoes-carrinho.spec.ts`: inclusão, subtotal, recarga, remoção e estado vazio.

O ciclo TDD registrou falha inicial por ausência da seleção/seção, depois reproduziu
dois riscos: subtotal descartando um produto incluído pelo preço recém-consultado e
consulta anterior prevalecendo sobre um catálogo novo. Ambos foram corrigidos antes
da validação final. Há 11 testes da seleção, 12 da interação e um novo teste de
leitura sem cache, além da regressão existente.

```bash
npm test -- --maxWorkers=2
npm run lint
npm run typecheck
npm run build
npx playwright test e2e/cardapio-publico.spec.ts e2e/sugestoes-carrinho.spec.ts --workers=1
```

O E2E usa o servidor de API falso e dados fixos, com verificações em celular, tablet
retrato, tablet paisagem e desktop. Confere axe no carrinho preenchido e ausência de
rolagem horizontal. Capturas de celular e desktop foram inspecionadas visualmente.
Isso não representa integração desta fatia contra Django real, homologação humana
com leitor de tela ou validação de pagamento.

Resultados locais: **353 testes Vitest em 48 arquivos**, lint, tipagem e build
passaram. A rodada Playwright de cardápio público e sugestões passou em **36
execuções**, nos quatro viewports. A suíte administrativa completa de Playwright
não foi repetida nesta fatia.

Capturas do E2E com dados fixos: [celular](evidencias-sugestoes/celular.png) e
[desktop](evidencias-sugestoes/desktop.png). O bowl dessa fixture está na categoria
Brunch e, por isso, recebe café, suco e doce; no catálogo real uma refeição como
a Galinhada segue a combinação de refrigerante, suco e doce descrita acima.

## Limites e publicação

O checkout público segue indisponível, conforme D-008/D-016 do projeto; a seção está no
carrinho atual e poderá ser reaproveitada na revisão final quando esse fluxo existir.
Não foram alterados contratos do backend, catálogo, preços, fotos ou infraestrutura.
As mudanças estão na branch local indicada acima; resultados locais não são prova
de CI ou publicação.
