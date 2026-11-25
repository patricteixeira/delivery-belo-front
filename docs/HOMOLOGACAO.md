# Frontend online para testes

O Dockerfile gera a saída standalone do Next e roda como usuário sem privilégios.
`NEXT_PUBLIC_ORIGEM_API` recebe a **origem HTTPS pública na compilação**;
trocar o domínio exige nova imagem. `NEXT_PUBLIC_AMBIENTE=homologacao` identifica
na interface que não há cobrança nem entrega real.

O workflow **Imagem de homologação** constrói no GitHub, inicia o servidor
compilado, verifica a página de entrada e o aviso, e exporta imagem privada com
SHA e checksum. `ORIGEM_API_SERVIDOR` é configuração de execução para o proxy
interno, que só permite leituras públicas. Navegador e API usam a mesma origem
para sessão e CSRF; o proxy externo exige uma senha adicional de testes.

Infraestrutura e operação: repositório `delivery-belo-docs`, `infra/README.md`.
O checkout de BH fica em `/bh/finalizar`, disponível nesta homologação. Revalida
itens, apresenta retirada/entrega, frete e total, envia chave de idempotência e
limpa o carrinho só depois de receber código válido. Em falha incerta, repete a
mesma tentativa, com os mesmos dados. Dados pessoais não são persistidos pelo
checkout no navegador; apenas a chave aleatória permanece na sessão até sucesso.

No adaptador falso, o acompanhamento pode oferecer **Simular pagamento aprovado**.
Com PagBank no sandbox, a finalização oferece Pix e cartão à vista conforme o
contrato da unidade. Após aprovação, fila e financeiro usam os registros do banco
de testes. O checkout atende BH.

O botão no carrinho e a rota `/bh/finalizar` só aparecem com
`NEXT_PUBLIC_AMBIENTE=homologacao`. A abertura comercial exige adequar e testar
essas condições no frontend, além de homologar o pagamento com o PagBank.

O workflow manual **Homologação online** usa o adaptador falso e um navegador no GitHub contra a AWS,
cria um pedido de teste, confere financeiro antes/depois, repete a confirmação para
verificar idempotência e conclui o pedido. Senhas são GitHub Actions secrets;
não há gravação de vídeo, trace ou screenshot com credenciais.
