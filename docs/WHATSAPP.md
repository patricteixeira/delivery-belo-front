# WhatsApp de BH — interface e operação

Atualizado em **03/11/2026**. Decisão D-FE-035, acompanhando D-036/D-037 do workspace.

## Estado confirmado

O backend usa Meta na homologação AWS de testes; Pix permanece falso. Uma mensagem
real recebeu a saudação do bot, confirmada no servidor e no aparelho do responsável.
A logo original da Belô foi aplicada ao perfil do número pela API da Meta. Essa
foto é independente da marca no frontend e do ícone do aplicativo Meta.

O aceite cobre a saudação. Vínculo pelo aparelho da compra, avisos reais de
pagamento/pronto/saída e atendimento humano em coexistência ainda exigem teste.
[Configuração, foto e evidências](https://github.com/patricteixeira/delivery-belo-docs/blob/main/docs/OPERACAO-WHATSAPP-META-BH.md).

## Receber no WhatsApp

No acompanhamento de BH, `ReceberNoWhatsapp` aparece enquanto o pedido não está
ligado a um contato. O clique solicita
`POST /api/unidades/bh/pedidos/{codigo_publico}/whatsapp/`, com cookies e CSRF.
O backend exige o cookie assinado do aparelho que comprou; não basta conhecer o
código público. Pedido já ligado ou encerrado não recebe um novo vínculo.

A resposta 201 contém `{url}`. O cliente HTTP admite somente `https://wa.me/`
ou a rota local autorizada do simulador. No canal Meta, abre uma mensagem pronta
com o código; o cliente precisa enviá-la. É esse envio que comprova o número e
abre a janela de atendimento. Não há envio automático ao telefone digitado no checkout.

Cada código novo revoga o anterior. O código é de uso único, expira em 24 horas e
fica como hash no banco. Loading desabilita o botão; falhas são mostradas na própria
tela, sem retry automático da mutação. Não copiar códigos ou links pessoais para logs.

## Fila e desfazer

Retirada pronta e saída para entrega podem ser desfeitas por dez segundos. A
contagem usa `transicao_desfazivel.expira_em` do servidor, e a ação envia o
`evento_id`; 409 indica transição/prazo inválido e exige atualizar a fila.
A entrega passa por `saiu_para_entrega` antes de ser concluída como entregue.
Esses comportamentos estão implementados; seu aviso pela Meta requer aceite real próprio.

## Simulador

O menu aparece para gestão de BH quando `NEXT_PUBLIC_AMBIENTE` é homologação ou
desenvolvimento. Essa condição do frontend não consulta o canal do backend.
O endpoint administrativo só funciona com `CANAL_WHATSAPP=falso`; no canal Meta
atual retorna 404. Assim, a presença do menu não indica falha da conexão real.
Usar uma instalação com canal falso para o roteiro do simulador.

## Fronteiras e verificação

- Tokens, App Secret, assinatura do callback e chamadas Graph pertencem ao backend/
  operação. Nunca usar `NEXT_PUBLIC_*` para credenciais da Meta.
- Cada mensagem distinta do cliente recebe o cardápio com acolhimento, sem espera
  de seis horas nem termos obrigatórios. Frases informais como `oi boa noite fazer
  pedido`, `fazer pedido`, abreviações, emoji e áudio também têm retorno. Códigos de
  vínculo têm resposta própria; ecos e reentregas do mesmo evento não duplicam envio.
- O link pessoal emitido pelo bot usa o fluxo de cliente recorrente; dados pessoais
  permanecem fora de localStorage/sessionStorage.
- Testes existentes: `receber-no-whatsapp.test.tsx`, `api-acompanhamento.test.ts`,
  `simulador-whatsapp.test.tsx` e testes da fila. Respostas simuladas nesses testes
  não certificam entrega no aparelho.
- A revisão documental não modifica componentes nem substitui o aceite
  humano dos fluxos pendentes ou a validação física da Epson.

Fontes: [contratos consumidos](CONTRATOS-API.md),
[contrato do backend](https://github.com/patricteixeira/delivery-belo-back/blob/main/docs/MENSAGENS.md) e
[homologação](HOMOLOGACAO.md).
