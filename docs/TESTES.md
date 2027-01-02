# Estratégia de TDD e testes

## Evidência de WhatsApp em 02/11/2026

Uma saudação real foi aceita na homologação, com registro no servidor e confirmação
no aparelho. A foto do perfil foi aplicada e conferida separadamente pela API da
Meta. Testes de componentes e mocks não substituem esse aceite. Vínculo de compra,
avisos reais dos pedidos e coexistência ainda exigem rodada própria.
[Contrato e cenários existentes](WHATSAPP.md).

A atualização documental não altera código nem constitui uma nova execução da
suíte local. CI, implantação, entrega no aparelho e impressão física são evidências
distintas; registrar o resultado efetivamente observado em cada uma.

Todo código de aplicação começa por um teste comportamental que falha pelo motivo
esperado. A suíte é desenho executável do produto, não uma etapa de cobertura posterior.

## 1. Referências técnicas

- O [guia oficial de Vitest do Next.js](https://nextjs.org/docs/app/guides/testing/vitest)
  orienta Vitest com Testing Library e recomenda E2E para componentes de servidor
  assíncronos ainda não suportados pelo runner.
- O [guia oficial de testes do Next.js](https://nextjs.org/docs/app/guides/testing)
  distingue unidade, componente, integração e E2E.
- O [Vitest recomenda MSW para requisições](https://main.vitest.dev/guide/mocking/requests),
  permitindo testar a fronteira HTTP sem trocar o código da aplicação.
- A [documentação do Playwright](https://playwright.dev/docs/next/writing-tests) orienta
  ações e asserções com espera automática, sem sleeps manuais.

Essas ferramentas estão fixadas no lockfile da fundação executável.

## 2. Ciclo obrigatório

Para cada comportamento:

1. **Red**
   - escrever o menor teste que expõe a regra;
   - executar só o recorte relevante;
   - confirmar falha por ausência do comportamento, não por erro de setup.
2. **Green**
   - implementar o mínimo que satisfaz o comportamento;
   - executar o recorte e depois a suíte relacionada.
3. **Refactor**
   - melhorar nomes, acessibilidade e estrutura;
   - manter toda a suíte verde;
   - remover duplicação comprovada, não criar abstração especulativa.

Correção de bug começa pelo cenário que reproduz o defeito. Uma mudança de contrato
começa pela atualização do teste de fronteira e da documentação.

## 3. Níveis de teste

### Funções puras

Testar:

- formatação de dinheiro sem alterar a string de transporte;
- formatação de horários e tempo decorrido;
- construção de chaves por unidade;
- política de retry por status e método;
- normalização do envelope de erro;
- transformação de dados apenas quando houver modelo de apresentação.

Evitar testar implementações triviais ou bibliotecas.

### Componentes e integrações

Vitest, Testing Library e `user-event` cobrem comportamento percebido:

- rótulos, papéis, foco e teclado;
- formulários e erros por campo;
- visibilidade por papel;
- estados carregando, vazio, offline, erro e sucesso;
- bloqueio de envio duplicado;
- preservação do rascunho;
- anúncio acessível de resultado.

Consultas devem preferir papel, nome e texto acessível. `data-testid` é último recurso.
Snapshots amplos de árvore não substituem asserções de comportamento.

### Fronteira HTTP com MSW

Handlers espelham somente contratos existentes e falham em requisição não tratada.
Cobrir:

- URL e método corretos;
- `credentials: "include"`;
- CSRF em cada mutação;
- rotação após login;
- strings decimais preservadas;
- unidade presente na rota;
- erro JSON normalizado;
- cancelamento por `AbortSignal`;
- ausência de retry em mutações.

Mocks não inventam checkout, pagamento ou endpoints futuros.

### E2E

Playwright cobre fluxos completos em navegador contra backend local com dados
determinísticos. Componentes de servidor assíncronos, navegação real, cookies, foco e
integração CSRF pertencem preferencialmente a este nível.

Não usar `waitForTimeout`. Esperar por estado observável da interface ou resposta
controlada.

## 4. Matriz de comportamento

### Fundação e cliente HTTP

- origem ausente/inválida impede inicialização com erro claro;
- GET envia credenciais e não envia CSRF desnecessário;
- POST/PATCH/PUT/DELETE enviam CSRF atual;
- erro desconhecido recebe fallback seguro;
- `401`, `403`, `404`, `409`, `429` não sofrem retry cego;
- logout remove o Query Cache.

### Autenticação

- preparar CSRF antes de habilitar entrada;
- credenciais válidas rotacionam token e carregam sessão;
- credenciais inválidas não enumeram conta;
- limite excedido bloqueia nova submissão imediata;
- sessão expirada preserva rota de retorno apropriada;
- saída bem-sucedida limpa dados;
- falha ao sair não apresenta sucesso falso.

### Unidade e autorização

- uma unidade redireciona automaticamente;
- várias unidades exigem escolha;
- nenhuma unidade mostra acesso vazio;
- slug não vinculado mostra `SEM_PERMISSAO` seguro;
- troca de unidade não exibe cache anterior;
- atendente não vê nem acessa configuração/cardápio;
- gerente e administrador recebem as ações corretas.

### Fila

- resposta FIFO é agrupada sem reordenar dentro da raia;
- polling ocorre a cada 10 segundos com tela visível;
- aba oculta pausa polling e foco refaz consulta;
- offline bloqueia mutação e reconexão atualiza;
- transição mostra progresso apenas no pedido;
- resposta `200` move/remove o cartão correto;
- `409` preserva estado e atualiza fila;
- `401` durante polling encerra contexto uma vez;
- detalhes exibem snapshots, endereço condicional e dinheiro correto;
- filtro `criado` e cancelamento respeitam papel e motivo;
- não existe ação `criado -> confirmado`.

### Configuração de entrega

- leitura preenche todos os modos;
- `PATCH` envia apenas campos alterados quando apropriado;
- frete fixo, grátis e por faixa normalizam campos incompatíveis;
- faixa duplicada, negativa ou ausente impede envio;
- tempos fora de 1–1440 mostram erro;
- erro do backend preserva o rascunho;
- sucesso atualiza estado-base e mensagem;
- saída com alteração pede confirmação;
- texto explica efeito somente em pedidos novos.

### Cardápio

- árvore inclui ativos/inativos e disponíveis/indisponíveis;
- relação fora da unidade não aparece e erro 404 não vaza origem;
- criar/editar cada recurso invalida a árvore;
- disponibilidade altera um único campo e aguarda servidor;
- falha restaura controle e mostra mensagem;
- categoria em uso trata `409 RECURSO_EM_USO`;
- mínimo/máximo inválidos não são enviados;
- preço permanece decimal textual;
- UI não oferece upload sem contrato.

### Acessibilidade

- entrada, navegação, quadro, diálogos e formulários sem violações automatizadas graves;
- fluxos principais completos somente por teclado;
- foco entra e retorna de diálogos;
- ações incluem número do pedido no nome acessível;
- polling não cria anúncios repetitivos;
- estados não dependem só de cor;
- 200% de zoom preserva operação.

## 5. Dados de teste

Fabricar o mínimo necessário com nomes de domínio em português. Conjunto integrado:

- duas unidades ativas;
- atendente vinculado apenas à primeira;
- gerente vinculado às duas;
- administrador com vínculos explícitos;
- pedidos nos estados `criado`, `confirmado`, `em_preparo` e `pronto`;
- cardápios diferentes com IDs potencialmente coincidentes entre conceitos;
- configuração de frete fixa numa unidade e por faixa na outra.

Os testes provam isolamento; não assumem catálogo compartilhado.

Senhas e pessoas são fictícias. Fixtures não usam dados pessoais reais nem cardápio não
confirmado como se fosse fonte oficial.

## 6. Comandos executáveis

Os comandos abaixo foram executados localmente e fazem parte da CI:

```text
npm run test
npm run test:watch
npm run test:e2e
npm run lint
npm run typecheck
npm run build
npm run verify
```

A CI executa instalação reprodutível, lint, tipagem, testes locais, build e E2E. No
aceite local do M7, `91` testes Vitest e `32` execuções Playwright passaram. Os E2E
cobrem celular, tablets e desktop, entrada, recarga, saída, unidade única, escolha entre unidades,
papéis, `slug` inválido, ausência de vínculo, fila completa, detalhes, as três transições
humanas, configuração de frete por faixa, CRUD hierárquico de cardápio, disponibilidade,
axe e rolagem horizontal. Um teste opt-in adicional executou login, sessão, CSRF,
entrega e cardápio contra Next.js, Django, PostgreSQL e Redis reais. Falhas do Playwright
publicam evidências por sete dias. O runner usa
um worker para evitar disputa do compilador de desenvolvimento entre rotas e reproduzir
a CI de forma determinística.

O aceite integrado local usa variáveis efêmeras, sem credenciais versionadas:

```powershell
$env:PORTA_E2E='3000'
$env:TESTE_INTEGRADO_DJANGO='true'
$env:USUARIO_INTEGRACAO_DJANGO='<usuario-local>'
$env:SENHA_INTEGRACAO_DJANGO='<senha-local>'
npx playwright test e2e/django-real.spec.ts --project=chromium-desktop
```

## 7. Cobertura e mutação

Não há meta percentual arbitrária para o primeiro marco. Relatório de cobertura ajuda a
encontrar caminhos esquecidos, especialmente em cliente HTTP e adaptadores. Áreas
críticas devem ter todas as decisões da matriz explicitamente testadas.

Teste de mutação pode ser introduzido em funções de regras quando houver volume que
justifique o custo. Não é dependência inicial.

## 8. Evidência de aceite

Uma PR de aplicação registra:

- comportamento Red criado;
- falha esperada observada localmente;
- suíte final e comandos executados;
- E2E relevante, quando houver;
- verificação manual de acessibilidade/responsividade;
- contrato/backend usado;
- documentação atualizada.

CI verde é necessária, mas não substitui a verificação do comportamento real contra o
backend local nos marcos de integração.

## Site público

### Componentes de servidor

Páginas públicas são Server Components assíncronos. O teste chama a função da página e
renderiza o elemento resolvido:

```tsx
const elemento = await PaginaCardapio({
  params: Promise.resolve({ slug_unidade: "bh" }),
});

render(<ProvedorCarrinho slugUnidade="bh">{elemento}</ProvedorCarrinho>);
```

MSW continua atendendo a fronteira HTTP, porque o leitor público usa `fetch` como
qualquer outro cliente.

### Servidor de API falso no E2E

O `page.route` do Playwright **não alcança** as requisições das rotas públicas: elas
saem do processo do Next, não do navegador. Por isso `e2e/servidor-api-falso.mjs` sobe
como segundo `webServer` e responde aos três contratos públicos com dados fixos;
`ORIGEM_API_SERVIDOR` aponta para ele durante o E2E, enquanto o painel segue usando
`NEXT_PUBLIC_ORIGEM_API`.

Sem isso, as rotas públicas só seriam testáveis contra o Django real, e o E2E deixaria
de ser determinístico.

### Cobertura

`e2e/cardapio-publico.spec.ts` percorre entrada, cardápio, produto e carrinho, confirma
a persistência após recarga, verifica que **nenhum caminho de finalização existe** e
roda axe com as etiquetas WCAG 2.2 AA nas quatro rotas públicas, nos quatro viewports.

Dois defeitos foram encontrados por esse E2E e não seriam vistos por teste de unidade:
hidratação divergente ao ler `localStorage` na inicialização do reducer, e `role="status"`
aplicado a um `<ul>`, que substituía o papel implícito de lista e deixava os `<li>` sem
contêiner para leitores de tela.

## Sugestões no carrinho

Em 09/09/2026, a fatia possui 11 testes básicos da seleção contextual, 163 da cobertura
BH/contexto, 164 da interação/renderização e um da leitura sem cache. Cada um dos
151 produtos BH é exercitado na seleção e no painel React. SP tem um teste explícito
de sugestões desativadas. Os testes também cobrem combos, adicionais, quantidades,
categorias novas, carrinhos completos, preço, opções, fechamento, falhas e cancelamento.

`node scripts/auditar-sugestoes-bh.mjs` verifica os 11.476 pares com repetição do
catálogo BH e gera uma matriz de 151 produtos com suas três ofertas. A fonte é uma
fixture do catálogo versionado, não uma consulta ao banco em execução. A suíte
Vitest completa passou com 668 testes em 49 arquivos.

`e2e/sugestoes-carrinho.spec.ts` percorre inclusão, subtotal, foco, persistência,
remoção, estado vazio e pedido com comida/café/suco nos quatro viewports, com axe no estado preenchido e
verificação de rolagem horizontal. A API é falsa; não equivale a integração real
com Django. Detalhes: [SUGESTOES-CARRINHO.md](SUGESTOES-CARRINHO.md).

A rodada conjunta de cardápio e sugestões passou em 39/40 execuções; todos os oito
casos de sugestões passaram. A recarga do carrinho falhou em tablet retrato e passou
5/5 ao ser repetida isoladamente sem mudanças. A intermitência permanece registrada;
não é uma rodada integralmente verde.

## Casa fechada

O servidor de API falso do E2E aceita `CASA_ABERTA=0` e devolve as casas fechadas, sem
simular relógio nem reimplementar a regra de expediente — ela é do backend e tem teste
próprio lá.

```bash
CASA_ABERTA=0 npx playwright test casa-fechada
```

`e2e/casa-fechada.spec.ts` cobre o aviso na entrada, o aviso no cardápio com o horário de
reabertura, o bloqueio de adicionar com a razão em texto, e axe nas rotas públicas nesse
estado. Sem a variável, os testes se declaram pulados em vez de falharem, para que
`npm run verify` continue verde sem esconder o cenário.

## Impressão térmica

`quadro-pedidos.test.tsx` cobre snapshot completo, aceite confirmado, falha da API,
opção desligada, reimpressão, erro de `window.print`, exclusão de pedidos criados,
escape de observações, retirada e descarte ao desmontar sem persistência de dados.
`e2e/impressao-termica.spec.ts` verifica BH/SP, CSS em modo print, acessibilidade,
comanda extensa, PDF de 80 mm e ausência de repetição ao atualizar/avançar o pedido.
A impressora física e a configuração silenciosa da estação exigem o aceite em loja
registrado em [IMPRESSAO.md](IMPRESSAO.md).

Validação local em 06/09/2026: a rodada de impressão e regressão do fluxo operacional
passou em 17 execuções Playwright com um worker; os três skips repetem somente o caso
PDF extenso, executado no desktop. BH/SP foram verificados nos quatro viewports, com
axe. PDFs curtos têm uma página, e a massa extensa tem sete páginas de largura medida
80,09 mm (arredondamento do Chromium), todas inspecionadas visualmente. Um teste de
regressão também confirma que a perda de acesso descarta a impressão pendente e que a
recuperação da consulta não a reenvia. Não houve teste em impressora física.

## Histórico de pedidos

`api-historico.test.ts` e `painel-historico.test.tsx` verificam filtros, contratos,
isolamento, dados congelados, recarga, falhas de acesso e segunda via. O teste de
navegação confirma que o atendente acessa o histórico. O E2E percorre lista, página,
filtros, detalhe, teclado, axe, impressão sem mutação, revogação e desconexão.

```bash
npm test -- --maxWorkers=1
npx playwright test e2e/historico.spec.ts e2e/impressao-termica.spec.ts --workers=1
```

`node scripts/verificar-historico-real.mjs` requer Django local no Docker, porta
8000, `DEBUG=True`, gateway falso e frontend na porta 3000 consumindo
`http://localhost:8000`. Cria unidades, usuário, sessão e pedidos temporários com
marcador exclusivo e os remove ao final. Não intercepta a API; substitui apenas
`window.print`, gera evidências em `test-results/historico-real/` e verifica que
revogação impede nova impressão. Não valida a impressora física.
