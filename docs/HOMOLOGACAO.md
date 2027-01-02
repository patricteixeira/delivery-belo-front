# Frontend online para testes

**Estado em 02/11/2026:** backend da AWS de testes usa Meta e Pix falso; uma
saudação real foi aceita. Logo do perfil do número aplicada pela API da Meta.
Vínculo de compra, avisos reais e coexistência ainda precisam de teste.
[Interface e limites](WHATSAPP.md).

O Dockerfile gera a saída standalone do Next e roda como usuário sem privilégios.
`NEXT_PUBLIC_ORIGEM_API` recebe a **origem HTTPS pública na compilação**;
trocar o domínio exige nova imagem. `NEXT_PUBLIC_AMBIENTE=homologacao` identifica
na interface que não há cobrança nem entrega real.

O workflow **Imagem de homologação** constrói no GitHub, inicia o servidor
compilado, verifica a página de entrada e o aviso, e exporta imagem privada com
SHA e checksum. `ORIGEM_API_SERVIDOR` é configuração de execução para o proxy
interno, que só permite leituras públicas. Navegador e API usam a mesma origem
para sessão e CSRF; o proxy externo exige uma senha adicional de testes.
O callback e os documentos públicos de privacidade/exclusão têm exceções exatas
à senha. Essa liberação não torna checkout, painel ou API administrativa públicos.

Infraestrutura e operação: repositório `delivery-belo-docs`, `infra/README.md`.
O checkout de BH fica em `/bh/finalizar`, disponível nesta homologação. Revalida
itens, apresenta retirada/entrega, frete e total, envia chave de idempotência e
limpa o carrinho só depois de receber código válido. Em falha incerta, repete a
mesma tentativa, com os mesmos dados. Dados pessoais não são persistidos pelo
checkout no navegador; apenas a chave aleatória permanece na sessão até sucesso.

A página de acompanhamento oferece “Simular pagamento aprovado” para pedido
pendente. O servidor confere ambiente e estado. Após aprovação, fila e financeiro
usam os mesmos registros de domínio da operação, isolados no banco de testes.
SP não recebe checkout. Produção real continua dependendo da integração do gateway.

O workflow manual **Homologação online** usa um navegador no GitHub contra a AWS,
cria um pedido de teste, confere financeiro antes/depois, repete a confirmação para
verificar idempotência e conclui o pedido. Senhas são GitHub Actions secrets;
não há gravação de vídeo, trace ou screenshot com credenciais.
