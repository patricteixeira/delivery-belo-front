# Segurança e privacidade do frontend

**Estado:** modelo para o primeiro marco administrativo. Infraestrutura e domínios de
produção ainda não foram definidos.

## 1. Ativos protegidos

- cookie de sessão HttpOnly;
- token CSRF legível pelo navegador;
- credenciais de entrada;
- nome, telefone, endereço e observações de clientes;
- cardápio e configuração de uma unidade;
- capacidade de alterar o estado de um pedido;
- vínculo e papel da pessoa operadora.

## 2. Fronteiras de confiança

O navegador e o frontend não são autoridades. DevTools, URL, estado local e JavaScript
podem ser adulterados. O backend revalida sessão, usuário ativo, unidade ativa, vínculo,
papel, relação entre recursos, transição e payload em cada chamada.

Ocultar um item de navegação reduz erro humano, mas não constitui controle de acesso.

## 3. Sessão

- Autenticação usa sessão Django; não existe JWT no frontend.
- `sessionid` é HttpOnly e nunca lido pelo JavaScript.
- Todas as chamadas usam `credentials: "include"`.
- A consulta de sessão reobtém vínculos atuais; não se confia indefinidamente no
  resultado do login.
- `NAO_AUTENTICADO` remove todo cache em memória e conduz à entrada.
- `SEM_PERMISSAO` mantém a sessão e não dispara loop de login.
- Logout aguarda a API, limpa cache e invalida a experiência local.

Nenhum dado de sessão ou pedido vai para `localStorage`, `sessionStorage` ou IndexedDB.

## 4. CSRF

Sequência obrigatória:

1. `GET /api/autenticacao/csrf/`;
2. ler o cookie `csrftoken`;
3. enviar `X-CSRFToken` no login;
4. reler o cookie após o login, pois ele é rotacionado;
5. enviar o valor corrente em todo `POST`, `PATCH`, `PUT` ou `DELETE`.

O cliente de API centraliza essa montagem para reduzir omissões. `CSRF_INVALIDO` não
gera retry automático da mutação: o frontend renova a preparação e pede uma repetição
consciente, evitando duplicidade ou aplicação inesperada.

## 5. Origem, CORS e cookies

O desenvolvimento local já foi provado com frontend e API em `localhost` ou
`127.0.0.1`, portas `3000` e `8000`, allowlist sem curinga e credenciais habilitadas. A
mesma família de host deve ser usada nos dois lados para preservar o comportamento dos
cookies. Origem não autorizada não recebe cabeçalho CORS.

Domínios finais permanecem abertos. A publicação só pode ocorrer depois de validar em
conjunto:

- origem exata do frontend e da API;
- allowlist CORS sem curingas com credenciais;
- origens confiáveis de CSRF;
- atributos `Secure`, `HttpOnly`, `SameSite`, `Path` e eventual `Domain`;
- HTTPS ponta a ponta;
- comportamento real nos navegadores suportados.

O frontend recebe a origem da API por variável pública validada no build. Não aceita
origem arbitrária por query string, conteúdo remoto ou entrada do usuário.

## 6. XSS e conteúdo

- React escapa texto por padrão; não usar `dangerouslySetInnerHTML` para nomes,
  descrições ou observações.
- URLs, quando introduzidas, precisam de protocolo e origem permitidos.
- `chave_foto` não vira URL executável por concatenação sem contrato de mídia.
- Mensagens técnicas do backend não são tratadas como HTML.
- Conteúdo colado em campos continua texto.
- Uma futura política CSP será definida e testada antes do deploy, compatível com fontes,
  imagens e scripts realmente usados.

## 7. Dados pessoais

- Mostrar telefone e endereço apenas na tela operacional que precisa deles.
- Evitar payload completo em notificações, títulos da página ou URLs.
- Não persistir respostas do TanStack Query em disco.
- Não incluir PII em analytics, logs, mensagens de erro ou ferramentas de sessão.
- Não copiar dados automaticamente para clipboard.
- Em tela compartilhada, detalhes podem ser recolhidos sem remover a informação
  necessária ao trabalho.

Política de retenção e base jurídica são responsabilidades transversais ainda abertas;
o frontend não declara conformidade jurídica apenas por minimizar armazenamento local.

## 8. Isolamento por unidade

- `slug_unidade` vem da URL e precisa existir nos vínculos da sessão.
- Chaves de consulta incluem a unidade.
- Troca de unidade cancela/abandona observadores anteriores.
- IDs nunca são usados sem a rota da unidade.
- Resposta `404` para recurso alheio não é transformada em mensagem que confirme a
  existência em outra unidade.
- Formulários só oferecem relações vindas do cardápio da unidade atual.

Testes devem usar duas unidades e provar ausência de vazamento visual e de cache.

## 9. Mutações e concorrência

- Botão em progresso impede envio duplicado local.
- Mutações não têm retry automático.
- A resposta do backend, não o clique, define sucesso.
- `409 TRANSICAO_INVALIDA` dispara atualização da fila e mantém explicação contextual.
- CSRF renovado não repete automaticamente o corpo anterior.
- Formulários preservam rascunho após falha, desde que ele não contenha senha.

O frontend não tenta reproduzir lock ou versão de banco. Conflitos são resolvidos pela
API e apresentados com recuperação segura.

## 10. Erros e logs

Em produção, mensagens ao usuário não expõem stack trace, SQL, cabeçalhos ou configuração.
Logs do navegador, quando inevitáveis, podem conter:

- método;
- padrão de rota sem IDs sensíveis;
- status HTTP;
- código de erro;
- identificador técnico gerado pelo servidor, se um contrato futuro o fornecer.

Nunca registrar:

- senha;
- `Cookie` ou `X-CSRFToken`;
- payload de login;
- nome, telefone, endereço ou observação;
- resposta completa de pedido;
- variáveis de ambiente.

## 11. Dependências e cadeia de fornecimento

- Dependência nova exige necessidade documentável e manutenção ativa.
- Versões resolvidas entram no lockfile.
- CI usa instalação reprodutível.
- CI executa `npm audit --audit-level=low` após a instalação, incluindo dependências
  de produção e desenvolvimento; qualquer vulnerabilidade conhecida faz a etapa falhar.
- Auditoria de vulnerabilidades é analisada; não se corrige cegamente com alteração
  destrutiva de versões.
- Segredos e arquivos `.env` não são versionados.
- Variáveis `NEXT_PUBLIC_*` são públicas por definição e nunca recebem segredos.
- Source maps e telemetria precisam de decisão de publicação e acesso.

## 12. Cabeçalhos e publicação

Antes de produção, validar no ambiente real:

- HTTPS e redirecionamento seguro;
- HSTS após domínio e certificados estabilizados;
- CSP em modo de relatório e depois aplicação;
- `frame-ancestors`/proteção contra incorporação indevida;
- `X-Content-Type-Options: nosniff`;
- `Referrer-Policy` adequada;
- `Permissions-Policy` mínima;
- respostas administrativas sem cache intermediário;
- ausência de indexação do painel.

Os valores exatos pertencem ao deploy real; não são declarados como concluídos enquanto
não houver infraestrutura.

## 13. Cenários obrigatórios de segurança

- login sem CSRF falha sem HTML técnico;
- CSRF antigo após login não é reutilizado;
- sessão expirada durante polling conduz à entrada uma única vez;
- atendente não acessa entrega/cardápio nem por URL direta;
- usuário de uma unidade não recebe dados cacheados da outra;
- mutação duplicada é bloqueada localmente e protegida pelo backend;
- pedido em estado alterado produz conflito seguro;
- logout limpa cache e histórico de dados sensíveis da aplicação;
- erro não imprime PII nem cookies;
- build não contém segredo.

## 14. Gate de segurança para produção

Em 21 de setembro de 2026, foram corrigidos os nove registros abertos do Dependabot
(cinco avisos GHSA distintos), atualizando Next.js e `eslint-config-next` para
`16.3.5`, Sharp para `0.35.4` tanto na dependência direta quanto no override,
Vitest/`@vitest/mocker` para `4.1.11` e a transitiva `js-yaml` para `4.3.2`.
`npm audit` passou de cinco pacotes vulneráveis para zero; a auditoria somente de
produção também passou sem vulnerabilidades. O lockfile preserva as versões exatas.
As atualizações locais foram instaladas sem executar scripts de instalação; o CI
faz a instalação completa com `npm ci` e valida lint, tipos, testes, fotos, build e E2E.
Auditoria sem alertas não equivale a aceite de segurança do ambiente de produção.

Em 16 de agosto de 2026, Next.js e `eslint-config-next` foram atualizados para `16.3.1`,
PostCSS para `8.5.26` e as correções transitivas compatíveis de `js-yaml` e `undici`
foram incorporadas sem `--force`. `npm audit` e `npm audit --omit=dev` passaram com `0`
vulnerabilidades.

Em 31 de julho de 2026, o M7 também
confirmou ausência de `console`, `localStorage` e `sessionStorage` no código de aplicação
e não encontrou segredos nem credenciais temporárias no bundle. O aceite opt-in contra o
Django real também percorreu login, sessão, CSRF, mutações administrativas e logout sem
persistir token no navegador.

O registro de julho de 2026 apontava `1` alerta alto de desenvolvimento em `brace-expansion`,
na mesma cadeia transitiva do ESLint; esse alerta não consta da consulta de setembro.
Na verificação de julho, CodeQL não estava habilitado neste repositório
privado: a API do GitHub respondeu `403`, e a habilitação depende de
[GitHub Code Security ou Advanced Security](https://docs.github.com/en/code-security/reference/code-scanning/troubleshoot-analysis-errors/advanced-security-must-be-enabled).
Esse gate externo permanece aberto, sem simular um workflow que não poderia publicar
resultados.

O painel só pode ser considerado pronto para produção quando:

- topologia de domínios, CORS, CSRF e cookies estiver testada em HTTPS;
- backend e frontend integrados passarem pelos cenários acima;
- headers e CSP forem verificados na resposta publicada;
- dependências e imagens de container forem auditadas;
- contas, papéis e revogação forem testados;
- observabilidade tiver sanitização comprovada;
- política de privacidade e retenção tiver validação responsável;
- não houver capacidade futura simulada como controle de segurança.
