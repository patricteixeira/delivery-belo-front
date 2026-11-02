# Constituição do frontend — Belô Café

Este documento define como o frontend deve ser pensado, construído e revisado. Ele
complementa `AGENTS.md`; não substitui instruções explícitas do responsável nem as
decisões de `docs/DECISOES.md`.

## Estado além do primeiro marco — 02/11/2026

O primeiro marco abaixo é histórico, não o limite atual do produto. BH já tem site,
carrinho, checkout/Pix falso na homologação AWS, acompanhamento, fotos, histórico,
financeiro e fluxos operacionais de impressão. A aceitação física da Epson continua
separada. WhatsApp usa Meta no backend e uma saudação real foi aceita; avisos reais
dos pedidos e coexistência ainda precisam de teste. Logo do perfil configurada na
Meta, independente da marca do site. [Contrato de interface](docs/WHATSAPP.md).

Credenciais Meta nunca vão para o frontend nem para `NEXT_PUBLIC_*`. O simulador
pode aparecer pelo ambiente web, mas o backend exige canal falso e recusa a rota
com 404 no canal Meta. Não tratar a visibilidade do menu como indicação do canal.

## 1. Propósito do primeiro marco

O primeiro produto frontend é o **painel operacional por unidade**. Ele transforma os
contratos administrativos já existentes no backend em uma experiência segura, rápida e
compreensível para atendentes, gerentes e administradores.

O marco inclui:

1. entrada e saída por sessão;
2. recuperação do contexto do usuário e de seus vínculos ativos;
3. escolha da unidade quando houver mais de uma;
4. fila de pedidos e transições humanas permitidas;
5. configuração de entrega para gerentes e administradores;
6. gestão do cardápio para gerentes e administradores.

Não fazem parte deste marco: site público, carrinho, checkout, pagamento, cupons,
relatórios, histórico completo, impressão, upload de fotos, notificações sonoras e
infraestrutura de produção. Fronteiras futuras podem ser preservadas, mas não haverá
interface fictícia para capacidade ainda inexistente.

## 2. Autoridades e precedência

Em caso de divergência, prevalecem:

1. instrução explícita mais recente do responsável;
2. `docs/DECISOES.md` deste repositório;
3. contratos e testes publicados pelo backend;
4. este documento;
5. demais documentos do frontend.

O backend é a autoridade de autorização, transições, preços, disponibilidade e
validação. O frontend antecipa erros úteis, mas nunca substitui essas regras.

## 3. Linguagem do produto e do código

- Textos da interface, mensagens, documentação e comentários usam português brasileiro
  natural, com acentuação correta em UTF-8.
- Rotas próprias, módulos, componentes, funções, variáveis, campos e estados do domínio
  usam português claro, sem acentos ou cedilha nos identificadores.
- O mesmo conceito recebe o mesmo nome na API, nos tipos, na interface e nos testes.
- Nomes impostos por React, Next.js, TypeScript, HTTP ou bibliotecas preservam a forma
  convencional quando traduzi-los prejudicaria a interoperabilidade.

Exemplos: `slug_unidade`, `configuracao_entrega`, `alterar_estado_pedido`,
`GrupoAdicional` e `/administracao/{slug_unidade}/pedidos`.

## 4. Engenharia orientada por comportamento

Todo código de aplicação segue TDD:

1. **Red:** escrever um teste de comportamento observável e confirmar a falha correta;
2. **Green:** implementar o mínimo necessário para passar;
3. **Refactor:** melhorar nomes e estrutura com a suíte verde.

Correções começam com um teste que reproduz a falha. Testes não devem acoplar a
detalhes privados, snapshots extensos ou estrutura incidental de componentes.

A pirâmide adotada combina:

- testes unitários para regras puras e formatação;
- testes de componente e integração para formulários, permissões e estados de tela;
- MSW na fronteira HTTP;
- E2E para autenticação, unidade, fila, configuração e cardápio.

## 5. Arquitetura do primeiro marco

A base será Next.js 16 com App Router, React, TypeScript estrito e Tailwind CSS. O
frontend é organizado por domínio, não por uma coleção genérica de componentes.

- TanStack Query administra somente estado remoto: sessão, pedidos, configuração e
  cardápio.
- Estado navegável fica na URL: unidade, tela e filtros que precisam sobreviver a
  atualização ou compartilhamento.
- Estado efêmero local permanece no componente ou formulário.
- Zustand não será instalado no primeiro marco. Um futuro carrinho público poderá
  justificar uma decisão própria, sem contaminar o painel atual.
- React Hook Form e Zod estruturam formulários e validam formatos de entrada/saída; as
  regras finais continuam no backend.
- Não haverá biblioteca visual pronta. Primitivas acessíveis serão construídas conforme
  a necessidade real e os tokens próprios do Belô Café.

A árvore, as fronteiras de módulos e as chaves de consulta estão em
`docs/ARQUITETURA.md`.

## 6. Sessão e CSRF

O painel não armazena token de autenticação. Todas as chamadas usam cookies do navegador
com `credentials: "include"`.

Fluxo obrigatório de entrada:

1. `GET /api/autenticacao/csrf/`;
2. ler o cookie `csrftoken`;
3. `POST /api/autenticacao/entrar/` com `X-CSRFToken`;
4. reler o token, pois o login o rotaciona;
5. `GET /api/autenticacao/sessao/` para hidratar usuário e unidades.

Toda mutação usa o CSRF mais recente. Uma resposta `NAO_AUTENTICADO` encerra o contexto
local e conduz à entrada; `SEM_PERMISSAO` preserva a sessão e explica a restrição.
Proteções visuais nunca substituem a autorização de cada endpoint.

## 7. Unidade como contexto explícito

Toda tela administrativa autenticada contém `slug_unidade` na URL. O mesmo valor faz
parte da chamada HTTP e da chave do TanStack Query. Trocar de unidade não pode reutilizar
dados da anterior.

Um usuário com uma unidade pode ser redirecionado diretamente. Com várias, escolhe uma
unidade ativa. Uma URL sem vínculo válido mostra a restrição e oferece retorno a uma
unidade autorizada; não tenta descobrir dados por força bruta.

## 8. Experiência operacional

O painel é uma ferramenta de trabalho, não um dashboard decorativo. Sua identidade deve
ser autoral e coerente com o Belô Café, mas cada escolha visual precisa melhorar leitura,
decisão ou continuidade.

- O pedido prioritário é legível sem abrir detalhes secundários.
- Estado nunca é comunicado apenas por cor.
- Ações críticas mostram consequência, progresso e resultado real do servidor.
- Falhas preservam o trabalho possível e oferecem recuperação explícita.
- Atualizações automáticas informam horário da última sincronização.
- Nenhuma transição crítica é apresentada como concluída antes da confirmação do
  backend.
- Tablet é o contexto operacional principal; celular e desktop continuam funcionais.

A especificação completa está em `docs/UX-PAINEL.md` e os critérios de acessibilidade
em `docs/ACESSIBILIDADE.md`.

## 9. Dados, cache e erros

- Valores monetários chegam e saem como strings decimais; não usar `number` como fonte
  de verdade para dinheiro.
- Respostas administrativas são `no-store`; o cache do TanStack Query é apenas memória
  efêmera da sessão da página.
- Chaves de consulta sempre incluem a unidade e filtros relevantes.
- O quadro de pedidos consulta a fila a cada 10 segundos enquanto visível e refaz a
  leitura ao recuperar foco ou conexão.
- Mutações invalidam somente os recursos afetados.
- Erros HTTP são normalizados para um tipo explícito com `codigo`, `mensagem`, `campos`
  e `status`, quando presentes.
- Não repetir automaticamente mutações. Leituras podem ter retentativa limitada em
  falhas transitórias; `401`, `403` e validações não entram em retry cego.

## 10. Segurança e privacidade

- Nunca guardar sessão, CSRF, telefone, endereço ou payloads de pedidos em
  `localStorage` ou IndexedDB.
- Nunca renderizar HTML fornecido por usuário sem uma necessidade aprovada e
  sanitização explícita.
- Não registrar credenciais, cookies, endereços, telefones ou respostas completas de
  pedidos em logs do navegador.
- Não codificar domínios finais antes da decisão de infraestrutura; a origem da API vem
  de ambiente validado.
- Dependências entram com justificativa, lockfile e revisão de manutenção.

O modelo de ameaças e os gates de publicação estão em `docs/SEGURANCA.md`.

## 11. Qualidade de entrega

Uma fatia só está concluída quando:

- o teste falhou antes da implementação e a suíte ficou verde depois;
- tipagem, lint e build passam;
- os estados carregando, vazio, erro, sem permissão e sucesso foram tratados;
- teclado, foco, leitura sem cor e responsividade foram verificados;
- o contrato consumido corresponde ao backend real;
- documentação e README refletem a mudança;
- não há código morto, placeholder enganoso ou capacidade futura apresentada como
  pronta.

## 12. Evolução consciente

Decisões novas ou revisadas entram em `docs/DECISOES.md` com data, contexto e
consequência. Mudanças de contrato atualizam `docs/CONTRATOS-API.md`, testes de fronteira
e as telas consumidoras na mesma entrega.

O frontend pode evoluir, mas não por acúmulo acidental de dependências ou padrões. Cada
abstração deve provar que reduz repetição real, preserva intenção e torna o artefato mais
durável.
