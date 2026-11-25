# Índice da documentação do frontend

Esta pasta reúne contratos, desenvolvimento e operação do site e do painel.
Para o ambiente publicado e as pendências comerciais, consulte
[Homologação](HOMOLOGACAO.md) e o [runbook AWS](https://github.com/patricteixeira/delivery-belo-docs/blob/main/infra/README.md).

## Ordem de leitura

Acompanhamento público de BH: [ACOMPANHAMENTO-PUBLICO.md](ACOMPANHAMENTO-PUBLICO.md),
com estados reais, leitura por código e atualização automática controlada.

Sugestões no carrinho: [SUGESTOES-CARRINHO.md](SUGESTOES-CARRINHO.md), implementadas
e validadas localmente na branch `new/sugestoes-carrinho` em 09/09/2026.

Histórico: [HISTORICO-PEDIDOS.md](HISTORICO-PEDIDOS.md) e financeiro:
[FINANCEIRO.md](FINANCEIRO.md), integrados à `main` em 09/09/2026 no conjunto da
PR #11, commit `881e9fca3c4e57fde8c6ab6c076b783efac4e98b`.

1. [`DECISOES.md`](DECISOES.md) — decisões vigentes e limites do primeiro marco.
2. [`CONTRATOS-API.md`](CONTRATOS-API.md) — rotas, permissões, cache e erros consumidos.
3. [`ARQUITETURA.md`](ARQUITETURA.md) — módulos, dados, estado remoto e fronteiras.
4. [`UX-PAINEL.md`](UX-PAINEL.md) — experiência operacional de cada tela.
5. [`ACESSIBILIDADE.md`](ACESSIBILIDADE.md) — critérios verificáveis de inclusão.
6. [`SEGURANCA.md`](SEGURANCA.md) — sessão, CSRF, privacidade e gates.
7. [`TESTES.md`](TESTES.md) — TDD, matriz de cenários e comandos executáveis.
8. [`OPERACAO-COZINHA.md`](OPERACAO-COZINHA.md) — fila, aviso sonoro e ajustes.
9. [`IMPRESSAO.md`](IMPRESSAO.md) — configuração, diagnóstico e aceite físico da Epson.

O [mapa dos primeiros marcos](MAPA-DE-EXECUCAO.md) preserva o planejamento e seus
aceites por data.

## Documentos de entrada

- [`../AGENTS.md`](../AGENTS.md) — regras normativas do repositório.
- [`../CLAUDE.md`](../CLAUDE.md) — constituição de engenharia e produto.
- [`../README.md`](../README.md) — estado operacional do repositório.

## Convenções de status

- **Implementado:** existe no branch principal do backend e tem testes publicados.
- **Pronto para integração:** contrato e código existem em uma PR estável, mas a
  incorporação no branch principal ainda precisa ser confirmada.
- **Decidido:** comportamento congelado para orientar TDD, ainda sem código frontend.
- **Futuro:** não deve gerar tela, rota ou promessa de entrega neste marco.

## Precedência

Quando houver divergência:

1. instrução explícita mais recente do responsável;
2. [`DECISOES.md`](DECISOES.md);
3. contrato e testes atuais do backend;
4. [`../CLAUDE.md`](../CLAUDE.md);
5. demais documentos desta pasta.

Uma inconsistência encontrada deve ser corrigida na mesma mudança. Não se mantém uma
segunda verdade apenas para preservar documentação antiga.

## Manutenção

Toda alteração de comportamento deve revisar, no mínimo:

- decisão afetada;
- contrato HTTP e tipos;
- estados de UX e acessibilidade;
- matriz de testes;
- etapa e critério de aceite no mapa de execução;
- README, quando o estado operacional mudar.

Documentação completa não significa antecipar detalhes incertos. Capacidade dependente
de pagamento, infraestrutura, retenção jurídica ou outro contrato inexistente permanece
marcada como futura até a decisão correspondente.

## Impressão térmica

[IMPRESSAO.md](IMPRESSAO.md) descreve a comanda de 80 mm, o aceite na estação Epson,
a reimpressão, a instalação do driver/Chrome e os testes físicos ainda pendentes.
