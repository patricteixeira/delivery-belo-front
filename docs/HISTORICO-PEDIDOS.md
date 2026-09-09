# Histórico de pedidos

Implementado em 6 de setembro de 2026, na branch `new/historico-pedidos`. Acesso pelo
menu **Histórico** ou `/administracao/{slug_unidade}/historico`. Atendentes, gerentes
e administradores consultam apenas unidades com vínculo ativo.

## Operação

O período inicial vai do primeiro dia do mês até hoje. **De**, **Até**, **Estado**
e **Número do pedido** são aplicados juntos; a busca aceita parte do número e não
distingue maiúsculas. Trocar filtros retorna à primeira página. Datas inclusivas
admitem até 366 dias. A referência das casas BH/SP é `America/Sao_Paulo`.

A consulta usa **criação do pedido**, enquanto o financeiro usa aprovação do
pagamento. Um número pode se repetir em dias diferentes; data/hora e identificador
interno distinguem os registros. Valores exibidos são os valores do pedido, inclusive
nos cancelados; não significam dinheiro recebido.

A lista mostra 20 pedidos por página, do mais recente ao mais antigo. Exibe número,
data/hora, cliente, tipo de atendimento, estado e total. **Ver pedido** carrega os
detalhes: cliente/endereço, itens, adicionais, observações, valores e registros de
alteração, incluindo o motivo de cancelamento quando disponível.

Filtros, página e pedido aberto ficam na URL. Recarregar preserva a consulta;
**Voltar à lista** conserva os filtros. O título do detalhe recebe foco ao abrir,
e os controles continuam acessíveis por teclado. O histórico não usa polling.

## Segunda via de 80 mm

**Reimprimir comanda** reconsulta o detalhe antes de solicitar a impressão. Falha
ou revogação bloqueia a solicitação e retira os dados da tela. Sem conexão, o botão
fica desabilitado. Impressões em andamento não aceitam outro clique; após encerrar
o diálogo, o operador pode solicitar outra via deliberadamente.

A cópia usa os snapshots do pedido e identifica **SEGUNDA VIA · HISTÓRICO**, o
estado atual e **NÃO INICIAR PREPARO**. É uma consulta de registro, não uma nova
ordem para a cozinha. Não envia mutação, não reabre o pedido e não confirma impressão
física. Pedidos de qualquer estado podem ter essa cópia identificada.

O driver Epson e o perfil do navegador seguem [IMPRESSAO.md](IMPRESSAO.md). A
impressão operacional automática mantém seu gatilho existente; o histórico oferece
somente ação manual. O teste em papel na loja continua pendente.

## Contrato e recuperação

Consome `GET /api/administracao/unidades/{slug}/pedidos/historico/` e
`GET /api/administracao/unidades/{slug}/pedidos/historico/{id}/`. A lista recebe
`inicio`, `fim`, `estado`, `numero` e `pagina`; campos vazios opcionais são omitidos.
Zod valida a resposta e mantém os valores monetários como strings decimais.

Unidade, filtros e identificador participam das chaves de consulta. Dados pessoais
ficam somente na memória enquanto a tela está montada; o cache usa descarte imediato
ao desmontar. `401` limpa os dados e encaminha à entrada com o retorno completo.
`403`/`404` ocultam o conteúdo; outras falhas oferecem nova tentativa. Nenhuma
resposta de outra unidade ou identificador divergente é apresentada.

## Testes

Os testes do contrato, tela, navegação e impressão existente passaram após o ciclo
Red/Green. `e2e/historico.spec.ts` verifica paginação, filtros, recarga, teclado,
acessibilidade, segunda via, revogação e conexão nos quatro tamanhos de tela.

Validação local em 06/09/2026:

- **329 testes Vitest** aprovados com um worker; lint, tipos e build aprovados.
- **20 cenários Playwright do histórico** aprovados nos quatro viewports. A
  regressão da impressão operacional passou em 13 cenários, com 3 skips do PDF
  extenso repetido fora do desktop.
- Inspeção visual de lista, detalhe e segunda via. Um teste de largura reproduziu
  o corte do ano no desktop (campo de 90 px); a correção ocupa a largura disponível
  do painel e preserva espaço para data completa e calendário nos quatro viewports.
- `scripts/verificar-historico-real.mjs` passou contra Django/PostgreSQL locais:
  21 pedidos em duas páginas, filtros combinados, itens/adicionais e valores,
  isolamento de unidade, segunda via sem mutação e bloqueio após revogação.
  Unidades, pedidos, usuário e sessão temporários foram removidos ao final.

Capturas e PDF ficam em `test-results/` (ignorados pelo Git). A API não foi
interceptada no aceite real; apenas `window.print` foi substituído. A impressão
física na Epson e a auditoria humana com leitor de tela permanecem separadas.

O primeiro CI completo revelou transbordamento do menu de gestão em tablet na
vertical após incluir o sexto destino. Um teste de navegação reproduziu a falha
localmente; a navegação agora permite quebrar a linha, mantendo todos os links
dentro da tela. A regressão confere o menu completo antes de trocar para atendimento.
