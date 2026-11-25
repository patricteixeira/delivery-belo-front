# Acompanhamento de pedidos de BH

Em `/bh/pedido/{codigo_publico}`, o cliente acompanha o pedido pelo código opaco
emitido na criação. O checkout de homologação oferece o link ao finalizar. Um
pedido vinculado ao WhatsApp também pode receber o link no resumo da compra.

## Contrato e apresentação

Consome `GET /api/unidades/bh/pedidos/{codigo_publico}/`. O backend confere unidade
e código; a resposta tem o contrato do acompanhamento anterior. O frontend valida
os dados com Zod e retém apenas número, estado, tipo de atendimento, valores,
estimativa inicial, vínculo de WhatsApp e situação do pagamento. A projeção
preserva o Pix Copia e Cola e sua validade quando presentes e descarta dados
pessoais adicionais.

Os estados apresentados são aguardando pagamento, confirmado, em
preparo, pronto, saiu para entrega, concluído e cancelado. `pronto` para retirada diz **Pronto para
retirada**; para entrega diz **Pedido pronto**, sem presumir saída de um entregador.
A estimativa não é uma contagem regressiva nem promessa de horário de chegada.
O acompanhamento mostra Pix pendente, cartão em análise e o resultado da cobrança.
Na homologação com adaptador falso pode mostrar o controle de simulação. Alterações
do pedido pertencem ao painel da equipe.

## Consulta e falhas

- Atualiza 15 segundos após cada consulta bem-sucedida; nunca acumula requisições.
- Pausa e cancela a leitura ao ocultar a aba ou ficar offline; retoma ao voltar.
- Aborta uma consulta que exceda dez segundos; falhas permitem tentativa manual.
- Em falha transitória, mantém o dado anterior com aviso e horário da última consulta.
  Espera 30 segundos antes de tentar automaticamente; em HTTP 429, espera 60 segundos.
- Um 404 retira o dado anterior e interrompe a consulta automática.
- Conclusão e cancelamento também encerram a atualização automática. A consulta
  manual permanece disponível, inclusive para conferir um estorno posterior.
- Trocar de código desmonta a consulta anterior e não reaproveita seus dados.

## Privacidade e limites

Somente BH tem a página. A leitura usa `cache: no-store` e
`referrerPolicy: no-referrer`, com credenciais de mesma origem na homologação e
`credentials: omit` nos demais ambientes. A página é dinâmica,
tem `noindex`, `nofollow` e `Referrer-Policy: no-referrer`; não grava token ou resposta
no localStorage, sessionStorage ou cache de consultas compartilhado.

O link permite acesso e deve ser guardado pelo cliente. Isso não elimina o histórico
de navegação nem os logs do servidor: na implantação, ocultar os códigos nas URLs dos
logs de frontend, API e proxy. Não encaminhar esses links para ferramentas de análise.

Testes focados cobrem contrato, estados, isolamento da página, falhas, timeout,
desmontagem, visibilidade, reconexão e metadados. Os cenários Playwright usam API
simulada e verificam navegador, acessibilidade, cabeçalhos e recarga em quatro telas.
O CI também executa os dois cenários em desktop contra `next start`, depois da
build, para conferir `Cache-Control: no-store` no HTML de produção. No servidor
de desenvolvimento, o Next usa `no-cache, must-revalidate`; as requisições de dados
continuam `no-store` nos dois ambientes. Esse modo usa `E2E_PRODUCAO=1` e só roda no
GitHub nesta entrega.

O backend testa a leitura com banco. O aceite comercial depende da validação
com o PagBank e da abertura do checkout no perfil de produção.
