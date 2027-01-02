# Acompanhamento de pedidos de BH

Implementado em 21/09/2026 na rota `/bh/pedido/{codigo_publico}`. A página atende
pedidos existentes pelo código opaco que o backend fornece na criação. O checkout
web foi integrado depois, na homologação BH com Pix falso. Avisos com link estão
implementados, mas sua entrega real em um pedido ainda exige aceite. Não há pesquisa
por número sequencial, telefone ou nome, nem geração de pedido nesta tela.

## Contrato e apresentação

Consome `GET /api/unidades/bh/pedidos/{codigo_publico}/`. O backend confere unidade
e código; a resposta tem o contrato do acompanhamento anterior. O frontend valida
os dados com Zod e retém apenas número, estado, tipo de atendimento, valores,
estimativa inicial e estado do pagamento. Campos inesperados, token e dados do Pix
são descartados da projeção usada pela tela.

Os sete estados reais são apresentados: aguardando pagamento, confirmado, em
preparo, pronto, saiu para entrega, concluído e cancelado. `pronto` para retirada diz **Pronto para
retirada**; para entrega diz **Pedido pronto**, sem presumir saída de um entregador.
A estimativa não é uma contagem regressiva nem promessa de horário de chegada.
Na homologação há confirmação simulada de pagamento e botão "Receber no WhatsApp"
enquanto não vinculado. O primeiro não movimenta dinheiro; o segundo exige o
aparelho da compra e mensagem enviada pelo cliente. Uma saudação real foi aceita
em 02/11/2026; vínculo e avisos reais ainda precisam de teste. [Contrato](WHATSAPP.md).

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

Somente BH tem a página; SP retorna não encontrado. A leitura usa `same-origin` na
homologação para a proteção externa e `omit` nos demais ambientes; não requer sessão
administrativa ou CSRF. A mutação de vínculo usa cookie do aparelho e CSRF. Não
envia Referer. Usa `cache: no-store`. A página é dinâmica,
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

O backend testa a leitura real com banco separadamente. O aceite integrado do
checkout ao acompanhamento depende da implementação do checkout e do gateway real.
