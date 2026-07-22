# Mapa de execução do frontend

**Estado em 22 de julho de 2026:** M0, M1 e M2 implementados e validados localmente;
shell administrativo e contexto de unidade formam o próximo marco.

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

**Estado:** implementado; aceite local concluído e integração sujeita à CI da PR.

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

**Estado:** próximo marco.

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

## M4 — Fila operacional de pedidos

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

## M5 — Configuração de entrega

**Dependência:** contrato da PR #4 integrado ao branch principal do backend.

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

## M6 — Gestão do cardápio

**Dependência:** contrato da PR #4 integrado ao branch principal do backend.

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

## M7 — Endurecimento e aceite integrado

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

## Dependências externas que não bloqueiam M1–M4

- provedor e meio de pagamento online;
- domínio e hospedagem finais;
- WhatsApp por unidade ou central;
- impressão automática;
- retenção jurídica;
- confirmações editoriais para carga completa do cardápio de BH.

Configuração e cardápio do painel dependem da integração da PR #4, mas não das decisões
acima.

## Próxima ação executável

Começar **M3 — Shell administrativo e unidade** pelo comportamento de uma única unidade
ativa, que encaminha a pessoa para `/administracao/{slug_unidade}/pedidos`. Em seguida,
provar múltiplas unidades, ausência de vínculo, slug inválido, navegação por papel e
limpeza visual na troca. Não iniciar a fila antes de o contexto explícito de unidade
estar verde.
