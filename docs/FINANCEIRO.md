# Painel financeiro

Implementado em 6 de setembro de 2026. Acesso pelo menu **Financeiro** ou por
`/administracao/{slug_unidade}/financeiro`.

Gerentes e administradores consultam faturamento confirmado, pedidos válidos,
ticket médio, estornos das vendas selecionadas e composição por itens, descontos
e entrega. O período inicial vai do primeiro dia do mês até hoje no fuso de BH/SP
(`America/Sao_Paulo`). Datas aplicadas ficam na URL e sobrevivem a recargas.
É possível consultar qualquer intervalo de 1 a 366 dias. O gráfico mostra evolução
diária, com tabela acessível dos valores.
Há tabelas dos 20 produtos mais vendidos e de vendas por categoria.

Administradores gerais têm a visão **Comparar unidades**, restrita pelo servidor
aos seus vínculos ativos de administrador. A rota administrativa continua indicando
a unidade de entrada; a consulta e o cache incluem unidade, visão e período.

## Atalhos do período

**Dia, Semana, Mês, Bimestre, Trimestre, Semestre e Ano** aplicam a consulta com um
clique, do começo do período atual até hoje, incluindo ambas as datas:

| Atalho | Início |
| --- | --- |
| Dia | Hoje |
| Semana | Segunda-feira da semana atual |
| Mês | Primeiro dia do mês atual |
| Bimestre | Primeiro dia de jan/mar/mai/jul/set/nov, conforme o bimestre atual |
| Trimestre | Primeiro dia de jan/abr/jul/out, conforme o trimestre atual |
| Semestre | 1º de janeiro ou 1º de julho |
| Ano | 1º de janeiro |

A data de referência vem do servidor no fuso `America/Sao_Paulo`. Os atalhos não
representam janelas móveis de 7/30/60 dias. O estado inicial seleciona **Mês**.
**Personalizado** foca o campo **De**; editar **De** ou **Até** também seleciona
esse modo. As datas manuais só consultam ao acionar **Aplicar período**.

`inicio`, `fim` e `atalho` preservam a seleção na URL e na troca para o comparativo.
Reabrir uma URL histórica mantém suas datas absolutas; clicar novamente num atalho
consulta o período atual. Atalho desconhecido, repetido ou incompatível com as datas
é tratado como personalizado, sem substituir o intervalo salvo. O parâmetro
`atalho` pertence à navegação; a API continua recebendo somente as datas.

## Como interpretar

- O período usa a aprovação do pagamento no fuso da unidade.
- O faturamento confirmado considera apenas pagamentos ainda aprovados.
- Estornos destas vendas já foram excluídos do faturamento; não os subtraia novamente.
  Um estorno posterior modifica o período original. Não é um relatório de saídas
  de caixa pela data do estorno.
- O valor por produto/categoria inclui adicionais, antes de desconto global e frete.
- Categoria de pedido antigo sem registro histórico aparece como
  **Categoria não registrada**, sem inferência a partir do catálogo atual.
- O banner de ambiente de testes identifica os valores simulados enquanto o
  gateway falso estiver configurado. Nenhum indicador representa saldo bancário,
  lucro, repasse ou liquidação de um provedor externo.

## Contrato e estados

Consome `GET /api/administracao/unidades/{slug}/relatorios/financeiro/` e
`GET /api/administracao/relatorios/financeiro/comparativo/`, ambos com `inicio` e
`fim` ISO. O contrato completo está em `delivery-belo-back/docs/FINANCEIRO.md`.
Zod valida a resposta; valores monetários são strings decimais, calculados no backend.
A conversão numérica no frontend serve somente à formatação e à altura das barras.

As consultas usam sessão por cookie, sinal de cancelamento e cache apenas em memória.
Atendente não inicia consulta. `401` limpa o cache e retorna à entrada; `403` ou outra
falha retira os números da tela e permite nova tentativa. Troca de unidade/visão/data
reinicia o contexto, sem conservar números da seleção anterior. Há estados de
carregamento, vazio, falha e atualização. Datas ainda não aplicadas não alteram o
relatório exibido. O horário de atualização usa o relógio local da estação.

## Verificação

- TDD: os testes falharam pela ausência da tela/link e, no incremento dos atalhos,
  pela ausência dos botões/cálculos e pela reaplicação que conservava datas inválidas.
- 315 testes Vitest passaram na suíte completa, com `npm test -- --maxWorkers=1`.
  Essa execução evita os limites de tempo atingidos na execução concorrente local.
  Lint, tipos e build passaram.
- 20 cenários Playwright passaram em celular, tablet retrato/paisagem e desktop,
  incluindo axe WCAG 2.2 AA, filtros, recarga, comparativo e restrição do atendente.
- Atalhos cobrem calendário, ano bissexto, viradas de período, URL histórica,
  uso por teclado, retorno ao personalizado e reaplicação após edição inválida.
- Inspeção das capturas de celular e desktop; tabelas extensas têm rolagem própria
  acessível, sem exceder a largura da página. Auditoria humana com leitor de tela
  e uso pela proprietária continuam separadas do aceite automatizado.

Aceite real local, com backend Docker e frontend em `http://localhost:3000`, cuja
origem pública da API seja `http://localhost:8000`:

```powershell
node scripts/verificar-financeiro-real.mjs
```

O script exige Django em desenvolvimento com gateway falso. Cria unidades, usuário,
sessão e vendas temporários, verifica `73.00` na unidade e `83.00` no comparativo,
executa o serviço de estorno e verifica `53.00` confirmados / `50.00` estornados.
Não intercepta HTTP. Remove os dados e a sessão ao terminar, inclusive em falha do
teste. A captura fica em `test-results/financeiro-real/financeiro.png`.

O painel consulta estornos existentes; esta entrega não cria uma ação de reembolso
no navegador nem integra checkout, cobrança ou provedor real.

[Atualização 05/10/2026: devoluções parciais na composição do faturamento](OPERACAO-COZINHA.md).
