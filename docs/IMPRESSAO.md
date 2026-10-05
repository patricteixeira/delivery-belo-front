# Impressão de pedidos na Epson

## Escopo e referência

Em 6 de setembro de 2026, o responsável confirmou que a impressora é Epson. O modelo
citado no plano de ação é TM-T20X, papel de 80 mm, com guilhotina; ele é a referência
técnica desta entrega. A etiqueta do equipamento e a interface instalada ainda precisam
ser conferidas na loja. Há variantes USB/serial e Ethernet; não se presume que toda
TM-T20X tenha simultaneamente as duas conexões.

O padrão solicitado em 28/09 e corrigido em 29/09/2026 é:
**pagamento aprovado → aceite automático → impressão automática → preparo**.
O aceite gera a comanda e mantém o pedido confirmado, com indicação de que aguarda
impressão. Depois do disparo pela estação, o servidor libera `em_preparo`.
Sem estação ou sem disparo, ele aguarda a comanda. Não exige ação dos cozinheiros por pedido.

Em **Pedidos → Operação da cozinha**, a gestão pode marcar **Exigir aceite manual**.
Nesse modo, **Aceitar pedido** encaminha a comanda e aguarda impressão da mesma forma.
Configurações são persistidas por unidade. Pedido não pago não entra em produção.

## Operação entregue

1. Configure uma vez o driver e o perfil Chrome dedicado descritos abaixo.
2. No computador da Epson, abra **Abrir estação da cozinha**, em
   `/administracao/bh/cozinha`, e mantenha essa página aberta. A impressão automática
   já está habilitada por padrão; não é necessário clicar em cada pedido nem reativar
   um checkbox após recarregar.
3. A estação consulta as comandas a cada cinco segundos, inclusive em segundo plano.
   O backend concede a reserva a uma estação por unidade. Outra estação fica em espera
   até a reserva de dois minutos expirar. Os painéis comuns não disputam a impressora.
   Aceite manual feito em outro computador também encaminha a comanda à cozinha.
4. O servidor autoriza o envio, a estação dispara a impressão e registra o disparo;
   só então o pedido vai para preparo. Registro repetido não imprime novamente.
5. **Imprimir** em preparo ou pronto permite outra via. Com impressão automática
   desligada, também fica disponível antes do preparo. Um cartão aceito aguardando
   a primeira comanda não oferece salto manual para preparo nem impressão fora da fila.

A comanda inclui unidade, número, data/hora de Brasília, entrega ou retirada, cliente,
telefone, endereço quando aplicável, quantidades, adicionais, observações e valores
gravados no pedido. Usa Synapsis local, preto sobre branco e área de conteúdo de 72 mm
em papel de 80 mm. Não é documento fiscal. Não recalcula nem altera o pedido.

Atualizar a fila, recarregar, retomar foco, repetir o webhook ou avançar de etapa não
gera outra via automática. Existe uma comanda durável por pedido. Antes de chamar a
impressão, o navegador consome a reserva no servidor; somente uma chamada pode receber
autorização. Reservas abandonadas antes disso voltam a ser disponíveis após dois minutos.
Pedidos já prontos, concluídos ou cancelados não disparam preparo por uma comanda atrasada.

A autorização fica registrada como **impressão solicitada**, não como confirmação
física. Após `window.print()` retornar, fica registrado como **impressão disparada**.
Uma interrupção antes desse disparo mantém o pedido aceito aguardando a comanda.
A gestão confere papel/spooler e usa **Recuperar impressão**, confirmando o reenvio
após a reserva de dois minutos vencer. Isso recoloca a comanda na estação sem iniciar
preparo. Uma falha de rede depois do disparo recupera somente seu registro. Esse caso não provoca retry automático que possa duplicar
uma comanda. O [Histórico](HISTORICO-PEDIDOS.md) permite segunda via em qualquer estado,
com identificação explícita e sem iniciar preparo. Novas configurações não reprocessam
pedidos antigos já confirmados ou em preparo.

## Instalação no computador da loja

1. Confira a etiqueta, instale o driver oficial correspondente à variante da Epson e
   faça a página de teste do sistema. Use USB ou rede conforme o equipamento instalado.
2. Configure a Epson como destino de impressão da estação. Defina bobina de 80 mm,
   orientação retrato, escala de 100%, margens zero e corte ao final do documento no
   driver. Desative cabeçalhos/rodapés do navegador. O driver controla a guilhotina.
3. Imprima uma comanda manualmente e confira o destino selecionado. Não deixe
   **Salvar como PDF** como destino da estação operacional.
4. Para saída sem intervenção no diálogo, use Chrome dedicado à operação com
   `--kiosk-printing`, um perfil separado e o endereço real do painel da unidade.
   O switch confirma a impressão com as configurações selecionadas no perfil; ele não
   escolhe sozinho o modelo Epson nem instala seu driver.

Exemplo de destino de atalho no Windows, substituindo a URL pela da unidade publicada:

```text
"C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="C:\BeloCafe\perfil-impressao-bh" --kiosk-printing --app="https://belo-bh.18-230-162-201.sslip.io/administracao/bh/cozinha"
```

Prepare e teste primeiro o perfil dedicado sem `--kiosk-printing`, selecionando a Epson
e suas preferências. Feche esse perfil e reabra pelo atalho com o switch. Para SP, use
o caminho `/administracao/sp/cozinha`, perfil próprio e a impressora da loja de SP;
a implantação atual continua concentrada em BH.
O instalador deve ajustar os caminhos ao computador; este exemplo não é executado pelo
projeto. Não foram alterados impressora padrão, driver, atalhos ou políticas do Windows
durante o desenvolvimento.

Em navegador comum, `window.print()` abre o diálogo. Não há API web nesta implementação
para reconhecer automaticamente o modo silencioso, ler papel/tampa/cortador ou assegurar
que uma folha saiu. O evento `afterprint` apenas encerra a solicitação local, inclusive
se o operador cancelar. O painel não registra “impresso com sucesso”.

## Falhas e recuperação

- Falha ao abrir a impressão mantém o pedido aceito e mostra orientação para tentar pelo
  botão **Recuperar impressão** da gestão, depois de conferir a fila da Epson. Não existe retry automático
  após a autorização de envio que possa duplicar uma comanda.
- Sem papel, impressora desligada ou fila do Windows travada: confira a fila do sistema
  antes de reimprimir para evitar duas vias quando o equipamento voltar.
- Se o browser perder o evento de encerramento, confira primeiro a fila da Epson e
  recarregue o painel para liberar a solicitação local. O padrão automático permanece.
- Sem conexão, o painel pausa o botão manual junto das ações operacionais. Dados
  pessoais não são gravados em localStorage, sessionStorage ou arquivos persistentes.
  Apenas UUID da estação e identificadores dos registros de disparo pendentes ficam
  em sessionStorage, sem dados pessoais. Recarregar recupera registros, sem outra via.
- Troca de unidade ou saída desmonta a comanda. Cada solicitação leva o snapshot da
  unidade autenticada que a originou; não existe mistura de pedidos entre casas.
- Falha na consulta da fila pausa a recepção e descarta solicitações locais. O servidor
  preserva comandas ainda não autorizadas. Renovar o login retorna à estação da cozinha.
- A gestão pode desligar **Imprimir automaticamente na cozinha**. Próximos aceites
  iniciam preparo sem impressão. Pedidos já aceitos aguardando comanda continuam
  aguardando; reative a estação para concluir essa etapa. Nada é impresso retroativamente.

## Validação e limites

Os testes automatizados verificam o comando de impressão, dados, tratamento de erros,
ausência de duplicação por atualização, isolamento de unidade e CSS paginado. Playwright
gera exemplos de 80 mm com dados fictícios em `test-results/`, incluindo pedido extenso.
Isso verifica o documento e o fluxo do browser, sem comprovar o spooler ou a Epson física.

Aceite em cada loja, ainda pendente:

- conferir modelo/interface, driver, impressora de destino e largura de papel;
- imprimir pedido curto e extenso, verificando acentos, observações, margens e corte;
- aceitar um pedido e obter uma única via sem diálogo no perfil dedicado;
- atualizar a fila e avançar de etapa sem nova impressão;
- simular falta de papel e recuperar sem duplicação;
- reimprimir e conferir isolamento entre BH e SP.

## Fontes técnicas

- [Epson TM-T20X — guia técnico e variantes de interface](https://files.support.epson.com/pdf/pos/bulk/tm-t20x_trg_en_reve.pdf).
- [Epson TM-T20X Ethernet — especificações de papel](https://epson.com.br/Para-empresas/Impressoras/Impressoras-de-Pontos-de-Venda/Impressora-de-Recibos-Epson-TM-T20X-%28Ethernet%29/p/C31CH26032).
- [Chromium — definição de kiosk-printing](https://chromium.googlesource.com/experimental/chromium/src/+/refs/tags/72.0.3626.20/chrome/common/chrome_switches.cc).
- [Chromium — impressão silenciosa seguindo kiosk-printing](https://chromium.googlesource.com/chromium/src.git/+/efe01e507637e822f481f1ce155d79d5333183ce).

[Atualização 05/10/2026: fonte 10 pt, total da linha antes do nome e comanda corrigida automática](OPERACAO-COZINHA.md).
