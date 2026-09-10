# Sugestões contextuais no carrinho

**Estado:** implementadas e consolidadas na `main` em 09/09/2026.

**Escopo de implantação: BH.** SP está fora desta etapa por orientação do responsável
em 09/09/2026. A seção exige explicitamente o slug `bh`, com teste que comprova sua
ausência em SP. A separação dos carrinhos e catálogos por unidade continua válida.

O carrinho preenchido de BH, quando a casa está aberta, oferece **Adicionar mais alguma coisa?**
antes do subtotal. Exibe até três produtos com foto quando disponível, nome, preço
e ação explícita. Não usa histórico de compras nem afirma que outros clientes
compraram aquela combinação.

## Como as combinações são escolhidas

| Contexto prioritário | Famílias preferidas, em ordem |
|---|---|
| Refeição | Refrigerante, suco, doce; água e café como alternativas |
| Petisco | Refrigerante, suco, água; doce e café como alternativas |
| Lanche | Café, suco, doce; água e refrigerante como alternativas |
| Café | Lanche, doce, água |
| Chá | Lanche, doce, água |
| Doce | Café, água, lanche |
| Apenas bebida fria | Lanche, doce, café |
| Vinho, cerveja ou drink | Petisco, água, doce |
| Café do empório | Xícara, doce, lanche |
| Xícara do empório | Café para levar, doce, lanche |
| Opção/adicional avulso | Lanche, doce, água |
| Categoria nova sem classificação | Suco, doce, café |

As regras normalizam acentos e caixa para reconhecer categorias e nomes do catálogo
atual. Refeição tem precedência sobre petisco, lanche, café, chá, doce e bebida
quando coexistem. Sobremesas são reconhecidas também em categorias de sanduíches.
A curadoria favorece itens como Coca Cola, suco de laranja, brigadeiros, espresso e
pão de queijo, sem fixar IDs ou preços. Dentro das alternativas, preserva uma ordem
determinística. Não há sorteio, dependência nova ou chamada a serviço de recomendação.

Produtos já no carrinho, fora do catálogo público atual, sem venda avulsa ou com
preço-base não positivo são excluídos. Álcool e itens identificados como opções/adicionais não são
oferecidos como complementos, mas fornecem contexto quando já estão no carrinho.
Empório recebe combinações próprias.

A seleção considera todas as linhas, suas quantidades e os nomes dos adicionais
escolhidos. Em combos, considera café, suco e doce descritos como integrantes da
montagem. Essa leitura é limitada às categorias de combos/brunch/box ou nome iniciado
por combo; café usado como ingrediente de um prato não conta como bebida.

Famílias ainda ausentes têm prioridade. Bebidas frias atendem o pedido quando sua
quantidade alcança a de refeições/lanches/petiscos: três pratos com uma Coca ainda
recebem sugestão de suco. Primeiro se diversificam famílias, depois se completam as
vagas com alternativas; famílias já presentes podem voltar ao final. Um carrinho
com comida, bebida e doce continua recebendo ofertas, sem repetir produtos incluídos.
Se os candidatos disponíveis se esgotarem, aparecem menos de três opções.

A seleção é uma curadoria por regras de nomes/categorias, sem histórico de vendas
ou modelo estatístico. Categorias novas recebem uma combinação geral; mudanças
editoriais devem ser conferidas pela matriz abaixo.

### Conferência com o catálogo versionado

O catálogo BH versionado possui **151 produtos em 24 categorias**. Todos receberam
três sugestões na seleção e na renderização do painel React. A auditoria também
verificou **11.476 pares com repetição**: dois produtos diferentes ou duas unidades
do mesmo produto, sempre com três ofertas distintas e nenhum produto já incluído.
Essa contagem comprova cobertura; a pertinência é definida pelas regras e pelos
testes de contexto, não inferida apenas da quantidade de ofertas.

A [matriz completa dos 151 produtos](evidencias-sugestoes/cobertura-bh.md) está
disponível também em [CSV](evidencias-sugestoes/cobertura-bh.csv) e
[JSON](evidencias-sugestoes/cobertura-bh.json). Exemplos da execução em 09/09/2026:

| Unidade e produto no pedido | Sugestões obtidas |
|---|---|
| BH — Galinhada Belô | Coca Cola R$ 10,00; suco de laranja R$ 16,00; brigadeiros da casa R$ 9,00 |
| BH — Espresso | Pão de queijo R$ 7,00; brigadeiros da casa R$ 9,00; água sem gás R$ 9,00 |
| BH — Brigadeiros da casa | Espresso R$ 10,00; água sem gás R$ 9,00; pão de queijo R$ 7,00 |
| BH — Chá Matte da Serra | Pão de queijo R$ 7,00; brigadeiros da casa R$ 9,00; água sem gás R$ 9,00 |
| BH — Aresti Sauvignon Blanc | Burrata da Casa R$ 69,00; água sem gás R$ 9,00; brigadeiros da casa R$ 9,00 |

São valores do arquivo versionado, não uma consulta ao banco em execução ou garantia
de preço futuro. A atualização do LiveMenu foi aplicada antes da consolidação na
main, incluindo fotos e restrições de venda. O iFood foi referência de interação,
sem importar seus preços. Dos 151 registros, seis são informativos e não permitem
venda avulsa; sua presença em carrinhos antigos também é coberta pela matriz.

A fixture `src/testes/fixtures/catalogo-bh-publicado.json` preserva nomes,
descrições, preços e fotos do arquivo de origem, com IDs sequenciais próprios para
teste. Seu SHA-256 de origem é
`d1973093b4edece28ceb96326e4f2c382465e805a030cfcfeeea917510caee2f`.
Ao atualizar o catálogo do backend, executar `node scripts/atualizar-fixture-bh.mjs`
e `node scripts/auditar-sugestoes-bh.mjs`; a fixture não é importada pelo código de aplicação.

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
da validação final. A ampliação da cobertura reproduziu falhas de categorias sem
oferta antes da correção. O bloqueio de SP também teve falha confirmada antes da
condição de ativação.

Há 11 testes básicos da seleção, 163 de cobertura/contexto (151 produtos e 12
cenários), 165 do painel (151 produtos e 14 cenários, incluindo SP desativado) e
um novo teste de leitura sem cache, além da regressão existente. Casos do pedido
inteiro incluem chá, vinho, empório, combos, adicionais, quantidade e todas as
famílias principais já presentes.

```bash
npm test -- --maxWorkers=2
npm run lint
npm run typecheck
npm run build
node scripts/auditar-sugestoes-bh.mjs
npx playwright test e2e/cardapio-publico.spec.ts e2e/sugestoes-carrinho.spec.ts --workers=1
```

O E2E usa o servidor de API falso e dados fixos, com verificações em celular, tablet
retrato, tablet paisagem e desktop. Confere axe no carrinho preenchido e ausência de
rolagem horizontal. Capturas de celular e desktop foram inspecionadas visualmente.
Esses E2E usam API falsa. Separadamente, a atualização do LiveMenu conferiu por HTTP
os 151 resumos e 151 detalhes no Django local real. Não houve homologação humana
com leitor de tela ou validação de pagamento.

Resultados locais após atualizar o LiveMenu: **677 testes Vitest em 50 arquivos**,
lint, tipagem e build passaram. A auditoria dos 11.476 pares passou. O E2E cobre também um pedido com
comida, café e suco, além da inclusão, persistência e remoção de sugestões.
A consolidação repete a suíte completa de Playwright; o registro histórico abaixo
permanece para rastrear a intermitência anterior.

A rodada inicial de Playwright de cardápio público e sugestões teve **39/40 execuções
aprovadas**. Os oito casos de sugestões (dois cenários em quatro viewports)
passaram. O teste existente `preserva o carrinho depois de recarregar` falhou em
tablet retrato: não encontrou Espresso e a tela mostrou carrinho vazio. A repetição
isolada do mesmo teste, sem alterar código ou teste, passou **5/5**. Há uma falha
intermitente local ainda sem causa confirmada; esta rodada completa não é verde.
O trace mostra navegação imediata após o clique, mas não comprova sozinho em que
ponto a inclusão/persistência deixou de ocorrer.

Capturas do E2E com dados fixos: [celular](evidencias-sugestoes/celular.png) e
[desktop](evidencias-sugestoes/desktop.png). O bowl dessa fixture está na categoria
Brunch e, por isso, recebe café, suco e doce; no catálogo real uma refeição como
a Galinhada segue a combinação de refrigerante, suco e doce descrita acima.

## Limites e publicação

O checkout público segue indisponível, conforme D-008/D-016 do projeto; a seção está no
carrinho atual e poderá ser reaproveitada na revisão final quando esse fluxo existir.
Na consolidação, a atualização do LiveMenu evoluiu o contrato público, o catálogo e
as fotos de BH. Ver [ATUALIZACAO-LIVEMENU-BH.md](ATUALIZACAO-LIVEMENU-BH.md).
A publicação na main é registrada separadamente do aceite operacional em produção.

## Encerramento da validação local

A rodada completa de E2E após as correções do LiveMenu foi interrompida em
09/09/2026 para liberar a estação, após relato de travamentos pelo responsável.
Ela não é contabilizada como aprovação completa. Testes unitários, lint, tipos,
build e conferências de catálogo/imagens anteriores à interrupção passaram.
A conclusão da regressão completa fica no GitHub Actions.

Os testes e containers Belô iniciados nesta rodada foram encerrados. Vitest local
passa a usar um worker sem paralelismo entre arquivos; vídeo Playwright fica no CI.
Regras: [VALIDACAO-LOCAL.md](VALIDACAO-LOCAL.md).
