# Operação da cozinha e ajustes

## Aviso sonoro de novos pedidos

O som vem ligado ao abrir ou recarregar a estação da cozinha. Se o navegador
bloquear a reprodução automática, clique em **Liberar som de novos pedidos** para
ouvir os avisos pendentes da página. **Silenciar novos pedidos** desliga o som
enquanto a página estiver aberta. **Ativar som de novos pedidos** liga de novo e
toca uma amostra para conferir o volume.

O som de três pulsos toca uma vez por pedido novo detectado na fila operacional,
após o pagamento confirmado. Ao abrir a estação, pedidos confirmados ainda
aguardando impressão também recebem aviso.
Se vários pedidos chegarem na mesma atualização, os avisos tocam em sequência.
A fila é consultada a cada 10 segundos e o aviso funciona com a impressão
automática desligada e durante a visualização de **Pedidos criados**.

## Operação da cozinha

No login cozinha, abrir **Cardápio disponível** na navegação ou **Bloquear ou liberar
itens do cardápio** na estação. Buscar produto e bloquear quando acabar; liberar
quando voltar. Aguarda confirmação da API e pausa alterações offline. Atendimento
não edita preços ou exclui cadastros. `Entrada`, `PRATOS`, `SOBREMESA` e `Drinks
clássicos` ficam ocultos no público de BH. SP conserva seu catálogo.

Desde 21/10/2026, a cozinha também pode **Marcar como pronto**. Para entregas, a
equipe registra **Saiu para entrega** antes de marcar **Entregue**. O padrão é
pagamento aprovado → aceite automático → impressão → preparo. Aceite manual é
configurável por unidade.

## Item indisponível em pedido pago

Gerência/administração usa **Trocar item ou devolver Pix** no cartão, antes da entrega.
Conversa com cliente, escolhe a linha e solução, registra motivo e confirma o acordo.
O link de telefone inicia contato humano; não há envio automático de mensagens.

Troca conserva quantidade e exige mesmo total da linha, incluindo adicionais. O
servidor valida valor/disponibilidade e rejeita diferença; não cobra silenciosamente.
Falha preserva o formulário. Repetir a mesma autorização não duplica o ajuste.

Devolução retira a linha inteira do preparo. O servidor calcula o valor pago com
desconto proporcional. Frete permanece se houver outros itens; a última retirada
cancela o pedido e solicita o saldo integral restante. A tela distingue aguardando
provedor e confirmado; homologação mostra **simulação, sem transferência real**.
O PagBank está integrado. A devolução precisa de aceite com o provedor antes
da operação comercial.

A comanda corrigida entra automaticamente na estação, informa revisão, substituto
e itens que não devem ser preparados. Cancelamento integral imprime **NÃO PREPARAR**.
Troca após pronto reabre preparo. A equipe confirma pronto novamente depois do
disparo da correção. Comanda em envio impede ajuste até registrar/recuperar disparo.
Histórico mantém indicação do item original, acordo, eventos e resultado do Pix.

## Contratos novos

- GET `/api/administracao/unidades/{slug}/disponibilidade-cardapio/`.
- PATCH `/api/administracao/unidades/{slug}/produtos/{id}/disponibilidade/` com apenas `disponivel`.
- POST `/api/administracao/unidades/{slug}/pedidos/{pedido}/itens/{item}/ajustar/`
  com tipo, UUID chave, motivo, contato_confirmado e, na troca, produto_id/adicionais_ids.

Pedido administrativo inclui `revisao_comanda`, `impressao_pendente` e `devolucoes`.
Item ajustado inclui tipo, nome_original, motivo, devolucao_estado, valor_devolucao
e dados_simulados. Histórico valida esses campos opcionais. Sessão/CSRF/escopo e
cache somente em memória seguem contratos anteriores. API permanece autoridade.

Comanda usa fonte base de **10 pt**, total da linha antes do nome do produto, com
adicionais/quantidade, papel 80 mm e conteúdo 72 mm. Total geral original permanece
no rodapé. [Configuração da Epson e limites do disparo](IMPRESSAO.md).

Financeiro mostra devoluções parciais na composição do faturamento. Quantidades e
produtos retratam a compra original. A exceção temporária de auditoria de desenvolvimento
está [documentada separadamente](EXCECAO-AUDITORIA-2026-10-05.md).
