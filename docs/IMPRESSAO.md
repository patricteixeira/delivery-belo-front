# Impressão de pedidos na Epson

## Escopo e referência

Em 6 de setembro de 2026, o responsável confirmou que a impressora é Epson. O modelo
citado no plano de ação é TM-T20X, papel de 80 mm, com guilhotina; ele é a referência
técnica desta entrega. A etiqueta do equipamento e a interface instalada ainda precisam
ser conferidas na loja. Há variantes USB/serial e Ethernet; não se presume que toda
TM-T20X tenha simultaneamente as duas conexões.

A proposta exige impressão automática na cozinha após aceite. No fluxo atual, esse
aceite corresponde a `confirmado -> em_preparo`, pelo botão **Iniciar preparo**.
Confirmar pagamento continua sendo responsabilidade do backend.

## Operação entregue

1. No computador conectado à Epson, abra a fila da unidade correta.
2. Ative **Imprimir ao iniciar preparo nesta estação**. A opção começa desligada e
   vale enquanto este painel estiver aberto; reative depois de recarregar, sair ou
   trocar a unidade. Isso evita disparos em computadores sem impressora configurada.
3. **Iniciar preparo** aguarda o servidor e solicita uma comanda usando a resposta
   confirmada. Se o servidor rejeitar a transição, nada é impresso.
4. **Imprimir** em um cartão confirmado, em preparo ou pronto permite outra via,
   independentemente da opção automática. Pedidos criados não geram comandas de cozinha.

A comanda inclui unidade, número, data/hora de Brasília, entrega ou retirada, cliente,
telefone, endereço quando aplicável, quantidades, adicionais, observações e valores
gravados no pedido. Usa Synapsis local, preto sobre branco e área de conteúdo de 72 mm
em papel de 80 mm. Não é documento fiscal. Não recalcula nem altera o pedido.

Atualizar a fila, retomar foco ou avançar para pronto/concluído não gera outra via.
Cada aceite imprime na estação que executou a ação; esta entrega não encaminha aceites
de outro computador para uma estação central de cozinha. Aceites simultâneos locais
são serializados em memória. Uma interrupção ou fechamento do navegador exige conferir
o papel e reimprimir o pedido. O [Histórico](HISTORICO-PEDIDOS.md) permite segunda
via em qualquer estado, com identificação explícita e sem iniciar preparo.
Fila durável com confirmação física não faz parte desta implementação.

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
"C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="C:\BeloCafe\perfil-impressao-bh" --kiosk-printing --app="https://SEU-DOMINIO/administracao/bh/pedidos"
```

Prepare e teste primeiro o perfil dedicado sem `--kiosk-printing`, selecionando a Epson
e suas preferências. Feche esse perfil e reabra pelo atalho com o switch. Para SP, use
o caminho `/administracao/sp/pedidos`, perfil próprio e a impressora da loja de SP.
O instalador deve ajustar os caminhos ao computador; este exemplo não é executado pelo
projeto. Não foram alterados impressora padrão, driver, atalhos ou políticas do Windows
durante o desenvolvimento.

Em navegador comum, `window.print()` abre o diálogo. Não há API web nesta implementação
para reconhecer automaticamente o modo silencioso, ler papel/tampa/cortador ou assegurar
que uma folha saiu. O evento `afterprint` apenas encerra a solicitação local, inclusive
se o operador cancelar. O painel não registra “impresso com sucesso”.

## Falhas e recuperação

- Falha ao abrir a impressão mantém o pedido aceito e mostra orientação para tentar pelo
  botão **Imprimir**. Não existe retry automático que possa duplicar uma comanda.
- Sem papel, impressora desligada ou fila do Windows travada: confira a fila do sistema
  antes de reimprimir para evitar duas vias quando o equipamento voltar.
- Se o browser perder o evento de encerramento, confira primeiro a fila da Epson e
  recarregue o painel para liberar a solicitação local. Reative a opção automática.
- Sem conexão, o painel pausa o botão manual junto das ações operacionais. Dados
  pessoais não são gravados em localStorage, sessionStorage ou arquivos persistentes.
- Troca de unidade ou saída desmonta a comanda. Cada solicitação leva o snapshot da
  unidade autenticada que a originou; não existe mistura de pedidos entre casas.
- Falha na consulta da fila descarta solicitações locais ainda pendentes. Recuperar o
  acesso não reenvia a última comanda; confira o papel antes de uma tentativa manual.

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
