# Mapa de execução do frontend

**Atualização de 02/11/2026:** os marcos iniciais abaixo foram ampliados com site,
checkout de homologação/Pix falso, acompanhamento e WhatsApp. Canal Meta ativo no
backend, uma saudação real aceita e foto do número aplicada. Avisos reais, vínculo
de compra e coexistência ainda exigem teste. [Contrato atual](WHATSAPP.md) e
[homologação](HOMOLOGACAO.md). Não inferir aceite físico da Epson desse resultado.

**Estado em 16 de agosto de 2026:** M0, M1, M2, M3, M4, M5 e M6 implementados e
validados; o M7 está em aceite final, limitado aos gates humanos e ambientais abaixo.

O mapa ordena fatias verticais verificáveis. Cada item de código segue Red, Green,
Refactor e termina com documentação coerente.

## M0 — Fundação documental

**Estado:** concluído.

Entregas:

- escopo do primeiro marco congelado;
- contratos do backend mapeados;
- arquitetura e stack decididas;
- experiência do painel especificada;
- segurança, acessibilidade e testes definidos;
- capacidades futuras explicitamente separadas.

Gate: nenhuma referência vigente a pagamento na retirada, Pix, checkout existente,
rotas antigas ou catálogo compartilhado.

## M1 — Scaffold executável e gates

**Estado:** implementado. A integração exige CI verde.

Objetivo: criar a menor aplicação Next.js executável com qualidade automática.

Sequência TDD:

1. teste de fumaça falha por ausência da página/shell;
2. scaffold Next.js 16 com TypeScript estrito e `src/`;
3. Vitest, Testing Library, `user-event` e MSW;
4. Playwright com servidor local;
5. ESLint, typecheck, build e scripts reais;
6. tokens CSS iniciais e página estrutural acessível;
7. CI reprodutível.

Decisões no scaffold:

- fixar versão LTS do Node compatível e registrar em arquivo do projeto;
- fixar versões resolvidas no lockfile;
- validar variável pública da origem da API;
- não instalar Zustand nem kit visual.

Gate:

- clone limpo instala e executa;
- teste, lint, tipagem e build passam;
- README contém apenas comandos comprovados;
- nenhuma tela fictícia de módulo futuro.

## M2 — Cliente HTTP, CSRF e sessão

**Estado:** implementado, integrado e verde no branch principal.

Objetivo: provar a fronteira real com o backend.

Sequência TDD:

1. cliente GET com `credentials` e erro normalizado;
2. leitura de cookie CSRF no navegador;
3. mutações com cabeçalho e sem retry;
4. preparação de CSRF;
5. formulário de entrada e códigos de erro;
6. rotação do token após login;
7. consulta de sessão;
8. saída confirmada;
9. limpeza de cache em sessão expirada/logout.

Gate:

- fluxo funciona contra backend local;
- cookies não são copiados para armazenamento persistente;
- `NAO_AUTENTICADO`, `SEM_PERMISSAO`, `CSRF_INVALIDO` e `LIMITE_EXCEDIDO` têm
  comportamentos distintos;
- E2E de entrar, recarregar e sair passa.

## M3 — Shell administrativo e unidade

**Estado:** implementado, integrado e verde no branch principal.

Objetivo: estabelecer navegação e isolamento por unidade.

Sequência TDD:

1. uma unidade redireciona diretamente;
2. várias unidades mostram escolha;
3. nenhuma unidade mostra estado sem acesso;
4. rota com `slug_unidade` inválido não monta dados;
5. navegação respeita papel;
6. troca de unidade limpa o contexto visual;
7. layout responsivo e foco de navegação.

Gate:

- duas unidades provam Query Keys e telas isoladas;
- atendente não vê módulos administrativos;
- URL, cabeçalho e API mostram a mesma unidade;
- teclado e 200% de zoom passam.

Evidência desta fatia:

- unidade única encaminha para `/administracao/{slug_unidade}/pedidos`;
- múltiplas unidades exigem escolha explícita e troca deliberada;
- ausência de vínculo e `slug` inválido não montam o conteúdo da unidade;
- gerente vê a navegação administrativa e atendente recebe apenas pedidos;
- a fatia permanece coberta na suíte consolidada de `91` testes Vitest e `32` execuções
  Playwright em celular, tablets e desktop.

## M4 — Fila operacional de pedidos

**Estado:** implementado e validado.

Objetivo: permitir que a unidade acompanhe e avance pedidos com segurança.

Sequência TDD:

1. lista FIFO e agrupamento nas três raias;
2. cartões com snapshot e detalhes;
3. estados carregando, vazio, erro e offline;
4. polling de 10 segundos, foco e reconexão;
5. `confirmado -> em_preparo`;
6. `em_preparo -> pronto`;
7. `pronto -> concluido`;
8. conflito e sessão expirada durante atualização;
9. filtro `criado` e cancelamento por papel/motivo;
10. responsividade e acessibilidade do quadro.

Gate:

- não existe confirmação manual de pagamento;
- mutações aguardam resposta e não repetem automaticamente;
- pedido concluído sai da fila só após sucesso;
- E2E cobre um pedido por todo o fluxo humano;
- polling não causa anúncio assistivo repetitivo.

Evidência desta fatia:

- leitura por unidade agrupada nas raias Confirmados, Em preparo e Prontos sem perder
  a ordem FIFO;
- detalhes usam exclusivamente snapshots do pedido, sem reler o cardápio;
- polling de 10 segundos pausa fora da aba visível ou offline, com atualização manual,
  por foco e por reconexão;
- mutações aguardam a resposta, afetam somente o cartão acionado e nunca repetem
  automaticamente;
- conflito refaz a leitura, expiração retorna à entrada e dados anteriores permanecem
  legíveis offline;
- gerente/administrador pode cancelar `criado` com motivo; atendente apenas consulta e
  nenhum papel recebe `criado -> confirmado`;
- Playwright leva um pedido por todo o fluxo humano em desktop e celular, com axe e sem
  rolagem horizontal.

## M5 — Configuração de entrega

**Dependência:** contrato da PR #4 integrado ao branch principal do backend.

**Estado:** implementado e validado.

Objetivo: gerente/administrador configurar atendimento da unidade.

Sequência TDD:

1. autorização visual e URL direta;
2. leitura do estado completo;
3. modos fixo, grátis e por faixa;
4. adição, remoção e ordenação de faixas;
5. estimativas e combinações inválidas;
6. `PATCH` parcial e CSRF;
7. rascunho, mudanças não salvas, sucesso e falha;
8. texto sobre efeito apenas em pedidos novos.

Gate:

- atendente recebe experiência de sem permissão e backend retorna 403;
- strings monetárias não sofrem ponto flutuante;
- erro de validação aparece junto ao campo;
- E2E altera cada modo e confirma persistência após recarga.

Evidência desta fatia:

- acesso direto de atendente é bloqueado antes da consulta e o backend permanece como
  autoridade para gerente e administrador;
- leitura e PATCH usam unidade na rota, sessão com credenciais, CSRF atual e Query Key
  isolada;
- modos fixo, grátis e por faixa removem valores incompatíveis do payload, mantendo
  dinheiro como string decimal e ordenando limites sem ponto flutuante;
- campos e faixas inválidos impedem envio; erros do backend ficam junto ao campo e não
  descartam o rascunho;
- alterações não salvas protegem fechamento e navegação, enquanto sucesso só é
  anunciado depois da resposta e redefine o estado-base;
- Playwright percorre o frete por faixa nos quatro viewports com axe e sem rolagem
  horizontal; a suíte consolidada possui `91` testes Vitest e `32` execuções E2E.

O fluxo foi repetido em 31 de julho de 2026 contra Next.js, Django, PostgreSQL e Redis
reais, com sessão, CSRF, alteração e recarga da configuração persistida.

## M6 — Gestão do cardápio

**Dependência:** contrato da PR #4 integrado ao branch principal do backend.

**Estado:** implementado e validado.

Objetivo: gerir o cardápio independente da unidade sem perder estrutura ou estado.

Sequência TDD:

1. leitura integral e hierarquia;
2. filtros de ativo/disponível;
3. CRUD de categoria;
4. CRUD de produto;
5. CRUD de grupo de adicionais;
6. CRUD de adicional;
7. alternância rápida de disponibilidade;
8. `RECURSO_EM_USO`, validações e relações fora da unidade;
9. confirmações destrutivas, foco e responsividade.

Gate:

- dois cardápios provam isolamento;
- recursos inativos podem ser encontrados e reativados;
- `ativo` e `disponivel` permanecem conceitos distintos;
- nenhuma interface de upload é exibida;
- E2E cria, edita, indisponibiliza e remove os recursos permitidos.

Evidência desta fatia:

- leitura integral preserva categorias, produtos, grupos e adicionais inativos ou
  indisponíveis, com filtros que mantêm o contexto ancestral;
- formulários usam somente relações retornadas pela unidade atual, preservam dinheiro
  como string decimal e não exibem upload sem contrato;
- CRUD dos quatro recursos, disponibilidade rápida, erros de campo e
  `409 RECURSO_EM_USO` aguardam o backend e preservam a leitura anterior em falhas;
- alterações não salvas protegem fechamento e navegação; exclusões nomeiam o recurso e
  explicitam a consequência;
- Playwright cria a hierarquia completa, indisponibiliza e remove em ordem segura nos
  quatro viewports, com axe sem violações e sem rolagem horizontal;
- a suíte consolidada possui `91` testes Vitest e `32` execuções Playwright.

Entrega e cardápio também foram repetidos em 31 de julho de 2026 contra o processo
Django real: disponibilidade de produto e CRUD de categoria foram persistidos e
restaurados pelo fluxo integrado.

## M7 — Endurecimento e aceite integrado

**Estado:** aceite final. Lint, tipos, `91` testes, build, `32` jornadas E2E, auditoria
completa de dependências e o aceite opt-in contra Django, PostgreSQL e Redis reais estão
verdes em 16 de agosto. Leitor de tela, alto contraste, zoom e julgamento visual
continuam humanos.

Objetivo: provar o primeiro marco como produto operacional coerente.

Entregas:

- suíte completa e E2E contra backend local;
- auditoria manual de teclado, foco, leitor de tela e zoom;
- revisão visual em 390×844, 768×1024, 1024×768 e 1440×900;
- verificação de ausência de PII em logs e armazenamento;
- teste de expiração, revogação de vínculo e troca de papel;
- performance e comportamento de polling medidos;
- documentação e README reconciliados com o código;
- checklist de produção separado, ainda não declarado concluído.

Gate do primeiro marco:

- autenticação, unidade, fila, entrega e cardápio funcionam juntos;
- backend PR #4 está integrado e verde;
- CI do frontend está verde;
- nenhum item futuro aparece como capacidade pronta;
- limitações de produção estão explicitamente registradas.

## Dependências externas que não bloqueiam M1–M6

- provedor e meio de pagamento online;
- domínio e hospedagem finais;
- WhatsApp por unidade ou central;
- instalação da Epson e validação física da impressão automática;
- retenção jurídica;
- confirmações editoriais para carga completa do cardápio de BH.

Configuração e cardápio do painel tiveram sua dependência de backend integrada na PR #4;
as decisões externas acima não bloqueiam seus marcos de frontend.

## Próxima ação executável

Executar a rodada humana de teclado, foco, leitor de tela, alto contraste e zoom nos
quatro viewports definidos. Só depois declarar o M7 concluído; automação e axe não
substituem esse aceite humano.

## Sugestões no carrinho — 09/09/2026

**Estado:** implementadas e consolidadas na `main`.

A seção está ativada somente em BH; SP fica fora da implantação atual. Os 151
produtos BH recebem três ofertas nos testes da seleção e do painel; 11.476 pares
foram auditados sem repetição de produtos já incluídos. A seleção considera o pedido
inteiro, quantidades, combos e adicionais. A inclusão confere preço e expediente e
preserva a montagem existente. O E2E verifica inclusão, recarga, remoção e carrinho
completo em quatro viewports com API falsa.
Rodada conjunta: 39/40 aprovados, incluindo todos os oito casos de sugestões. A
recarga em tablet retrato falhou uma vez e passou 5/5 na repetição isolada sem
mudanças; causa não confirmada.
A consolidação inclui a atualização do LiveMenu de BH. Foram conferidos 151 resumos
e 151 detalhes no Django local real; esse aceite de leitura não cobre pagamentos.
Naquele incremento, checkout era futuro. Depois foi integrado na homologação com
Pix falso. Ver [SUGESTOES-CARRINHO.md](SUGESTOES-CARRINHO.md) e [HOMOLOGACAO.md](HOMOLOGACAO.md).

## Impressão Epson de 80 mm

A fatia térmica amplia a fila com comanda e disparo após aceite, preservando os contratos
existentes. Instalação do driver, Chrome dedicado e aceite em papel nas duas unidades
continuam pendentes. Ver [IMPRESSAO.md](IMPRESSAO.md).
