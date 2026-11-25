# Decisões vigentes do frontend

Registro das decisões que orientam a implementação. Este documento prevalece sobre
rascunhos anteriores do frontend.

## D-FE-001 — Primeiro marco é o painel administrativo

**Status:** decidida em 22 de julho de 2026.

O primeiro marco cobre autenticação, contexto de unidade, fila operacional,
configuração de entrega e gestão do cardápio. Site público, carrinho, checkout,
pagamento, promoções, relatórios, impressão, histórico completo e upload de fotos ficam
fora deste marco.

## D-FE-002 — Cardápio e operação são isolados por unidade

**Status:** herdada e confirmada em 22 de julho de 2026.

Cada unidade possui cardápio, configurações e pedidos próprios. O `slug_unidade` aparece
na URL do painel, na rota da API e na chave de consulta. Dados de uma unidade nunca são
reutilizados como fallback de outra.

## D-FE-003 — Pagamento é online e futuro

**Status:** herdada e confirmada em 22 de julho de 2026.

Não existe pagamento na retirada, Pix provisório, confirmação manual ou interface que
simule compra concluída. A futura fase de pagamento terá decisão e contratos próprios.
O painel não pode executar `criado -> confirmado`.

## D-FE-004 — Backend é autoridade de domínio e autorização

**Status:** decidida em 22 de julho de 2026.

O frontend melhora compreensão e previne entradas evidentemente inválidas, mas o
backend decide permissões, transições, disponibilidade, relações e cálculos. Valores
monetários atravessam a fronteira como strings decimais.

## D-FE-005 — Sessão Django e CSRF, sem token persistido

**Status:** decidida e implementada no M2 em 22 de julho de 2026.

Todas as chamadas usam `credentials: "include"`. Login e mutações enviam o cookie
`csrftoken` no cabeçalho `X-CSRFToken`. A sessão permanece em cookie HttpOnly; não se
usa JWT nem armazenamento persistente do navegador.

## D-FE-006 — Next.js App Router com TypeScript estrito

**Status:** decidida e implementada no M1 em 22 de julho de 2026.

A fundação usa Node.js 24.14.1, npm 11.11.0, Next.js 16.3.1, React 19.2.8, App Router e
TypeScript 6.0.3 em modo estrito. Tailwind CSS acelera composição, mas tokens e
primitivas visuais são próprios; não haverá kit visual genérico. Versões resolvidas
estão fixadas no lockfile e dependências futuras entram somente no primeiro uso.

## D-FE-007 — TanStack Query administra estado remoto

**Status:** decidida e aplicada à sessão, fila, entrega e cardápio até o M6.

Sessão, fila, configuração e cardápio usam TanStack Query. Chaves incluem unidade e
filtros. O quadro consulta a fila a cada 10 segundos na aba visível, refaz a leitura ao
recuperar foco ou conexão e informa a última sincronização.

Zustand não entra no primeiro marco: a URL resolve estado navegável, formulários
resolvem rascunhos e componentes resolvem estado efêmero. Um futuro carrinho público
exigirá decisão separada.

## D-FE-008 — Formulários explícitos, sem duplicar a autoridade

**Status:** decidida e aplicada à entrada, entrega e cardápio até o M6.

React Hook Form organiza formulários e Zod valida formatos de fronteira. Regras
replicadas por usabilidade não são tratadas como segurança e devem refletir o contrato do
backend. Erros de campo retornados pela API permanecem visíveis junto ao controle.

## D-FE-009 — TDD em quatro níveis de evidência

**Status:** herdada e detalhada em 22 de julho de 2026.

Toda fatia começa em Red e passa por Green e Refactor. A evidência combina:

- funções puras;
- componentes e integrações com Vitest e Testing Library;
- fronteira HTTP com MSW;
- fluxos reais de navegador com Playwright.

Cobertura percentual é sinal auxiliar, não substituto de cenários comportamentais.

## D-FE-010 — Sucesso crítico só existe após resposta do servidor

**Status:** decidida e aplicada à fila, entrega e cardápio até o M6.

Transições de pedidos, alterações de entrega e mutações de cardápio não mostram sucesso
otimista. A ação entra em progresso, aguarda a resposta, invalida o recurso correto e
preserva uma recuperação explícita quando falha. Mutações não recebem retry automático.

## D-FE-011 — Painel tablet-first e responsivo

**Status:** decidida em 22 de julho de 2026.

O contexto primário é um tablet ou monitor no balcão, sem abandonar celular ou desktop.
O quadro preserva prioridade e ações em largura reduzida; nenhuma função depende de
hover, precisão de mouse ou cor isolada.

## D-FE-012 — WCAG 2.2 nível AA como alvo

**Status:** decidida em 22 de julho de 2026.

Semântica, teclado, foco, contraste, ampliação, alvos de toque, mensagens de erro e
atualizações dinâmicas são critérios de aceite. Automação ajuda a encontrar falhas, mas
verificação manual continua obrigatória.

## D-FE-013 — Identidade visual sem template de dashboard

**Status:** decidida e validada na entrada do M2 e na fila do M4 em 22 de julho de 2026.

O painel deve comunicar a identidade do Belô Café com tipografia, ritmo, cor e materiais
próprios, sem reproduzir dashboards SaaS genéricos. Autoria visual não pode competir com
legibilidade operacional. A entrada confirmou uma direção editorial e tátil com
contraste quente, tipografia própria e materialidade contida; a fila evoluiu esses
tokens como trilho de comandas, com três raias responsivas e ações textuais explícitas.

## D-FE-014 — Integração do contrato é confirmada antes do consumo

**Status:** decidida e confirmada em 22 de julho de 2026.

Configuração de entrega e cardápio administrativo só avançam para aceite integrado após
o contrato correspondente estar no branch principal do backend. A PR #4 foi integrada e
ficou verde antes do M3. M5 e M6 foram comprovados contra uma fronteira HTTP
determinística fiel a esses contratos e repetidos contra o processo Django real em 31
de julho de 2026. Os aceites humanos e de infraestrutura seguem como gates do M7.

## D-FE-015 — Infraestrutura e domínios finais permanecem abertos

**Status:** decidida em 22 de julho de 2026.

A origem da API será configurada por ambiente. Não se fixa `app.belocafe.com.br`,
`api.belocafe.com.br`, CORS ou política de cookies como se produção já estivesse
decidida. Esses itens entram no gate de publicação quando a infraestrutura for definida.

## D-FE-016 — Site público é celular-first e renderizado no servidor

**Status:** decidida em 16 de agosto de 2026.

O painel é cliente com TanStack Query porque depende de cookie de sessão e polling. O
site público é o oposto: leituras anônimas, sem cookie, cacheáveis, com necessidade de
SEO e primeira pintura rápida em rede móvel. Entrada, cardápio e produto são Server
Components lendo os contratos públicos com `revalidate` de 60 segundos; o carrinho é a
única ilha cliente. TanStack Query não entra no site público.

Isso não é o BFF adiado em `ARQUITETURA.md` §6: nenhuma credencial, sessão ou
autorização transita pelo servidor do Next. `ORIGEM_API_SERVIDOR` existe porque, sob
Docker, o endereço alcançável pelo processo do Next difere do alcançável pelo navegador.

O contexto é celular-first, invertendo o painel, que é tablet-first. WCAG 2.2 AA
permanece como alvo verificável.

## D-FE-017 — Rotas públicas na raiz com slug de unidade

**Status:** decidida em 16 de agosto de 2026.

As rotas públicas são `/`, `/{slug_unidade}`, `/{slug_unidade}/produto/{produto_id}` e
`/{slug_unidade}/carrinho`. `/bh` e `/sp` funcionam como links diretos para Instagram e
WhatsApp.

Consequência a lembrar: segmentos estáticos vencem dinâmicos no App Router, então
**todo nome de rota de topo vira slug reservado**. Com duas unidades é irrelevante; a
restrição existe para ser reavaliada se o número crescer.

O detalhe de produto usa rota interceptada: sobreposição quando navegado a partir do
cardápio, página inteira em acesso direto ou recarga. A URL é a mesma nos dois casos.

## D-FE-018 — Carrinho em Context, por unidade, sem dado pessoal

**Status:** decidida em 16 de agosto de 2026.

O carrinho usa Context com `useReducer`, não Zustand. É uma árvore só, com poucos
consumidores, e a persistência é um efeito simples; instalar dependência aqui
contrariaria a postura de usar dependências como ferramentas, nunca como fundações. A
decisão é revisitável com motivo medido.

A persistência usa `localStorage` com chave por unidade e envelope versionado. Guarda
identificadores, quantidades, adicionais e observação de item. **Não guarda dado
pessoal**, e nome, telefone e endereço do checkout nunca serão persistidos no navegador.

Um carrinho por slug, nunca mesclados, decorrência da D-001: identificador de produto de
BH não existe em SP.

O estado inicial é sempre vazio e a restauração acontece após a montagem. Ler o
armazenamento no inicializador produziria marcação diferente no servidor e no cliente, e
a hidratação falharia.

## D-FE-019 — Retirada e entrega são escolhidas no checkout

**Status:** decidida em 16 de agosto de 2026.

O cardápio informa os tempos estimados de retirada e entrega, mas não pede a escolha. O
carrinho exibe apenas subtotal; frete, desconto e total pertencem à finalização, junto da
escolha do modo de atendimento.

Consequência aceita: a faixa de frete deixa de funcionar como alavanca de ticket médio
durante a navegação.

## D-FE-020 — Slot de imagem reservado e conteúdo de marca no frontend

**Status:** decidida em 16 de agosto de 2026.

O cardápio nasce foto-first, com proporção fixa reservada para que a chegada das imagens
não desloque o layout. Enquanto não existe storage, `resolverUrlFoto` devolve vazio e a
interface renderiza um vazio desenhado, parte da linguagem visual. Quando o storage
existir, `NEXT_PUBLIC_BASE_FOTOS` passa a apontar a origem e nada mais muda.

`Unidade` não possui endereço, horário nem telefone no backend, e não existe rota que
liste unidades. Enquanto for assim, esses dados são conteúdo editorial versionado em
`src/dominios/unidades-publicas/conteudo-casas.ts`. Custo aceito: segunda fonte de
verdade que a cliente não edita pelo painel. Tempos estimados e frete continuam vindo de
`/api/unidades/{slug}/informacoes/`.

## D-FE-021 — Estado operacional vem do backend e bloqueia adicionar

**Status:** decidida em 17 de agosto de 2026.

O site público passa a mostrar se cada casa está aberta e, quando fechada, quando
reabre. `aberto_agora` é calculado pelo backend no fuso da unidade; o frontend só
escolhe o texto e, quando fechada, qual é o próximo dia com expediente.

**Casa fechada impede adicionar ao carrinho.** O controle explica a razão em texto,
nunca apenas por cor ou esmaecimento. O carrinho já montado permanece intacto e
persistido — o que fica indisponível é acrescentar itens novos.

Consequência aceita: quem navega fora do horário não consegue montar o pedido para o
dia seguinte.

## D-FE-022 — Leituras com estado operacional não são cacheadas

**Status:** decidida em 17 de agosto de 2026.

`GET /api/unidades/` e `GET /api/unidades/{slug}/informacoes/` carregam `aberto_agora`,
que muda com o relógio, e por isso são lidas com `no-store`. `/cardapio/` e
`/produtos/{id}/`, que são o payload pesado, mantêm a revalidação de 60 segundos
na navegação comum. Desde 09/09/2026, a leitura do catálogo no carrinho e as consultas
de produto/expediente para incluir sugestões usam `no-store` (D-FE-028).

A alternativa seria receber só o expediente e calcular o estado no navegador, mas isso
duplicaria a regra em dois lugares, que divergiriam. Ao volume deste projeto o custo de
uma leitura fresca por renderização é irrelevante.

Consequência técnica: as páginas públicas passaram a ser dinâmicas. Sem o `no-store`
explícito, o Next tentava pré-renderizar a entrada durante a build, quando a API sequer
existe.

## D-FE-023 — Endereço e expediente saem do frontend

**Status:** decidida em 17 de agosto de 2026, revogando parte da D-FE-020.

Endereço, expediente e a lista de unidades passam a vir da API. `conteudo-casas.ts`
guarda apenas a apresentação editorial de cada casa, que segue amarrada à direção visual
ainda não desenhada.

O layout público da unidade deixou de conferir o slug contra uma lista local: o backend
devolve `404` uniforme para unidade inexistente ou inativa, e manter a lista seria uma
segunda fonte de verdade sobre quais casas existem.

## D-FE-024 — Synapsis atual em toda a interface

**Status:** solicitada e implementada em 6 de setembro de 2026.

Site público e painel usam a entrega final Synapsis de 06/09/2026, com faces reais
100, 300, 400, 500, 600, 700 e 900. Os pesos intermediários do CSS foram aproximados
ao peso disponível mais próximo, com desempate para o mais forte. Tamanhos,
entreletras, cores e organização das telas permanecem os mesmos.

Os arquivos são locais, em WOFF2, sem síntese de peso ou itálico e carregados conforme
o uso. Horários e valores alinhados usam o recurso `tnum` nativo. A fonte anterior,
a face auxiliar de algarismos e seu gerador foram removidos. Versões e integridade
estão em [`TIPOGRAFIA.md`](TIPOGRAFIA.md).

## D-FE-025 — Comanda térmica e aceite na estação Epson

**Status:** implementada em 6 de setembro de 2026; aceite físico pendente.

Epson é a marca confirmada pelo responsável; TM-T20X de 80 mm é o modelo de referência
citado nos requisitos. Esta decisão amplia D-FE-001 para incluir impressão. A estação
ativa o disparo após `confirmado -> em_preparo`, com resposta bem-sucedida da API. A
opção é local ao painel aberto, não é restaurada automaticamente e não afeta outra
unidade. O botão **Imprimir** permite vias adicionais dos pedidos em operação.

`window.print()` usa o driver do sistema. Saída sem diálogo exige configuração externa
do Chrome dedicado (`--kiosk-printing`). Nenhuma infraestrutura de impressão é instalada
implicitamente. O pedido nunca depende do sucesso da impressora, e `afterprint` não é
comprovante físico. Contrato, instalação, limites e aceite: [IMPRESSAO.md](IMPRESSAO.md).

## D-FE-026 — Financeiro administrativo sem dependência do provedor

**Status:** código e testes concluídos em 6 de setembro de 2026; integrado à
`main` em 9 de setembro de 2026 no conjunto da PR #11.

Por autorização do responsável, D-FE-001 é ampliada para incluir o financeiro,
consumindo o contrato testado na branch de mesmo nome do backend. A integração
do conjunto permanece coordenada por PRs, preservando a Fase 5 local e a impressão.

O backend calcula todos os indicadores. Datas, atalho e visão ficam na URL; unidade,
período e visão compõem a chave de consulta. O painel inclui evolução diária com
tabela acessível, produtos/categorias e comparação autorizada. A linguagem distingue
vendas confirmadas, estornos destas vendas e valores simulados. O relatório não
introduz integração de pagamento, saldo bancário, lucro ou ação de estorno no
navegador. Detalhes: [FINANCEIRO.md](FINANCEIRO.md).

Os atalhos de dia, semana, mês, bimestre, trimestre, semestre e ano usam períodos
do calendário até hoje no fuso das casas, com semana iniciada na segunda-feira.
Aplicam a consulta diretamente e preservam a visão. Datas históricas salvas não
são recalculadas na recarga. Personalizado permite editar o intervalo antes de
aplicar; a evolução do gráfico permanece diária em todos os períodos.

## D-FE-027 — Histórico e segunda via

**Status:** autorizado em 6 de setembro de 2026; integrado à `main` em 9 de
setembro de 2026 no conjunto da PR #11.

D-FE-001 é ampliada para incluir o histórico, disponível aos papéis operacionais
com vínculo ativo. A consulta preserva período, estado, número, página e detalhe
na URL; não faz polling e não permite transições de pedido. A criação no fuso da
unidade determina o período, diferentemente da aprovação usada no financeiro.

A reimpressão consulta o detalhe novamente e identifica segunda via, estado e
**NÃO INICIAR PREPARO**. Falha de acesso ou conexão impede uma nova impressão.
Dados sensíveis não são persistidos no navegador. Contrato, comportamento e
evidências: [HISTORICO-PEDIDOS.md](HISTORICO-PEDIDOS.md).

## D-FE-028 — Complementos contextuais com inclusão explícita

**Status:** implementado e consolidado na `main` em 9 de setembro de 2026.

**Ativação restrita a BH**, conforme a orientação do responsável: SP não será
implantada agora. Um teste verifica que a seção não aparece no carrinho de SP.

O carrinho de BH aberta oferece até três complementos do catálogo da unidade,
com a chamada **Adicionar mais alguma coisa?**. A seleção usa curadoria por contexto,
exclui itens já presentes e não alega frequência de compra de outros clientes.
Todos os 151 produtos BH possuem cobertura. Quantidades, combos, adicionais e
demais produtos do pedido alteram a oferta; um pedido com todas as famílias presentes
continua recebendo alternativas disponíveis. Categorias novas têm uma regra geral.

A inclusão confere produto e expediente sem cache; grupos de opções exigem montagem
no detalhe. Preço alterado exige novo clique após apresentação do valor atual.
Falha, indisponibilidade ou fechamento preservam o pedido. O carrinho vazio não
mostra sugestões. O checkout continua sujeito a D-008/D-016 do projeto.

Comportamento, limites da curadoria e evidências: [SUGESTOES-CARRINHO.md](SUGESTOES-CARRINHO.md).

## D-FE-029 — Cardápio BH conforme LiveMenu

A atualização de 09/09/2026 usa os dados e as imagens do LiveMenu de BH. Treze fotos
foram baixadas com nomes versionados; onze faltavam e duas substituem imagens antigas.
A lista e o detalhe usam `preco_minimo`, `venda_avulsa` e `informacoes` da API.
Componentes do executivo e espumantes sem opção ativa são informativos, sem inclusão
avulsa. O carrinho revalida essa restrição e exclui esses produtos das recomendações.
SP conserva seu catálogo e permanece com recomendações desativadas.

Ver [ATUALIZACAO-LIVEMENU-BH.md](ATUALIZACAO-LIVEMENU-BH.md).

## D-FE-030 — Edição e conferência completa do carrinho de BH

Em 21/09/2026, o responsável autorizou avançar no que não depende da proprietária,
que retorna no dia seguinte. O carrinho de BH permite editar adicionais, quantidade
e observação na própria linha. Cancelamento e falha preservam a montagem anterior.
Consultas sem cache ao abrir e salvar verificam produto e funcionamento da casa;
mudança de preço ou opções durante a edição exige nova confirmação explícita.

Montagens idênticas se reúnem, somando quantidades pelo preço conferido, com aviso
prévio. Quantidades devem ser inteiras de 1 a 32767; observações têm até 2000
caracteres. A conferência inicial solicita `incluir_opcoes=1` em BH para considerar
preços dos adicionais, indisponibilidade e limites atuais de seleção.

SP continua sem edição e sem recomendações. O checkout público continua indisponível;
nenhum pedido ou pagamento real é criado por esta entrega. A integração do provedor
real e a homologação operacional continuam pendentes das decisões responsáveis.

## D-FE-031 — Envio de fotos pelo painel de BH

Em 21/09/2026, a continuidade autorizada inclui selecionar uma foto, conferir a
prévia, salvar e remover com confirmação. A interface só atualiza a chave após
resposta positiva da API. Erros mantêm o rascunho; conflito exige conferir o catálogo
atual. Sessão expirada retorna ao login. O endpoint administrativo exige gestor e
CSRF; o cliente HTTP passa FormData ao navegador sem impor Content-Type JSON.

JPEG, PNG e WebP têm limite de 5 MiB e 16 megapixels no servidor, que gera WebP de
até 2048 px e remove metadados. Chaves `envios/bh/{uuid}.webp` são servidas pela API;
as fotos originais continuam na base estática existente. SP não oferece upload.
A implantação requer aplicar a migração do backend e persistir a pasta de fotos.

## D-FE-032 — Acompanhamento público independente da cobrança

Na continuidade autorizada em 21/09/2026, BH recebe a página de acompanhamento de
pedidos já existentes. A leitura usa código opaco e unidade, sem sessão da equipe,
cache ou persistência no navegador. Mostra os estados reais e valores congelados,
com pausa em aba oculta/offline e recuperação explícita de falhas. Não ativa SP,
checkout ou operações de pagamento. [Contrato e limites](ACOMPANHAMENTO-PUBLICO.md).

## D-FE-033 — Impressão automática antes do preparo

Em 29/09/2026, o responsável confirmou a sequência: pagamento aprovado, aceite
automático, impressão automática e preparo. Esta decisão substitui a ordem anterior
que colocava o pedido em preparo antes da comanda, inclusive a independência do
preparo em relação à impressão descrita nas decisões anteriores.

O cartão aceito fica aguardando impressão; a estação autoriza e dispara o comando
sem clique por pedido, usando o perfil silencioso da Epson. O registro posterior
libera o preparo no servidor. Falha do comando não libera preparo. Falha de rede
recupera somente o registro, sem reimprimir. A gestão pode recuperar envio interrompido
após conferir papel/spooler e vencer a reserva. Aceite manual continua configurável,
mas preserva a mesma ordem. Desligar impressão antes do aceite é uma exceção explícita.
Evento do navegador não constitui confirmação física da Epson.

## D-FE-034 — Disponibilidade, pronto pela gestão e resolução de item pago

Em 05/10/2026, cozinha recebe bloqueio/liberação; pronto fica na gerência. O painel oferece troca acordada pelo mesmo total ou Pix pelo provedor com confirmação assíncrona. Comanda corrigida automática indica substituições/retiradas; fonte base 10 pt e total da linha antes do nome. [Operação e limites](OPERACAO-COZINHA.md).

## D-FE-035 — Bot de WhatsApp, saída para entrega e desfazer

Em 21/10/2026, acompanhando D-036 e D-037 do workspace: pedido de entrega pronto
oferece "Saiu para entrega" e, depois, "Entregue", numa raia própria; a cozinha
(atendente) marca pronto. Pronto de retirada e saída mostram "Desfazer" com a
contagem do prazo calculado no servidor, porque avisam o cliente pelo WhatsApp. O
acompanhamento oferece "Receber no WhatsApp" enquanto o pedido não está ligado a um
número; só aceita como destino `wa.me` ou o simulador. O simulador do WhatsApp
existe no painel de BH só em homologação e desenvolvimento, para a gestão.

## D-FE-036 — Aviso sonoro de novos pedidos na cozinha

Em 12/11/2026, a estação da cozinha usa a fila operacional da unidade para tocar
uma vez por pedido novo detectado após a confirmação do pagamento. A consulta
continua ativa ao visualizar pedidos criados e em segundo plano na estação. O som
vem ligado por padrão. Se o navegador bloquear o toque, a estação mantém os avisos
pendentes e oferece um botão para liberar a reprodução.
[Operação da cozinha](OPERACAO-COZINHA.md#aviso-sonoro-de-novos-pedidos).
