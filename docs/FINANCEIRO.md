# Painel financeiro

Implementado em 6 de setembro de 2026. Acesso pelo menu **Financeiro** ou por
`/administracao/{slug_unidade}/financeiro`.

Gerentes e administradores consultam faturamento confirmado, pedidos válidos,
ticket médio, estornos das vendas selecionadas e composição por itens, descontos
e entrega. O período inicial vai do primeiro dia do mês até hoje no fuso de BH/SP
(`America/Sao_Paulo`). Datas aplicadas ficam na URL e sobrevivem a recargas.
É possível consultar qualquer intervalo de 1 a 366 dias, incluindo um dia, semana
ou mês. O gráfico mostra evolução diária, com tabela acessível dos valores.
Há tabelas dos 20 produtos mais vendidos e de vendas por categoria.

Administradores gerais têm a visão **Comparar unidades**, restrita pelo servidor
aos seus vínculos ativos de administrador. A rota administrativa continua indicando
a unidade de entrada; a consulta e o cache incluem unidade, visão e período.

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

- TDD: os testes falharam pela ausência da tela/link antes da implementação.
- 280 testes Vitest passaram na suíte completa; lint, tipos e build passaram.
- 12 cenários Playwright passaram em celular, tablet retrato/paisagem e desktop,
  incluindo axe WCAG 2.2 AA, filtros, recarga, comparativo e restrição do atendente.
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
