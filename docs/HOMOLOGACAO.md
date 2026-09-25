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
O checkout do cliente ainda não foi implementado. Este pacote permite testar os
módulos existentes, e não declara concluída uma compra pelo navegador.
