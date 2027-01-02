# Arquitetura do frontend

**Base histórica:** fundação M1, autenticação M2, shell/contexto de unidade M3, fila operacional
M4, configuração de entrega M5 e cardápio administrativo M6 executáveis em 31 de julho
de 2026.

Este documento descreve a primeira arquitetura executável do painel administrativo.
Incrementos posteriores incluem site, checkout/Pix falso na homologação, fotos,
acompanhamento, histórico e financeiro. Em 02/11/2026, WhatsApp Meta está ativo no
backend com uma saudação real aceita e logo do número aplicada.
[Interface e limites](WHATSAPP.md), [homologação](HOMOLOGACAO.md) e contratos
específicos prevalecem sobre os recortes do marco inicial abaixo.

## 1. Contexto

O frontend é uma aplicação independente que consome o backend Django por HTTP. O
navegador mantém a sessão em cookie HttpOnly, envia credenciais em cada requisição e
protege mutações com CSRF.

```mermaid
flowchart LR
    P["Pessoa operadora"] --> N["Next.js no navegador"]
    N -->|"sessão + CSRF; JSON"| A["API Django"]
    A --> D["Domínio e autorização"]
    D --> B[("PostgreSQL")]
    N -. "cache apenas em memória" .-> Q["TanStack Query"]
```

O backend continua sendo a autoridade. O frontend contém apresentação, interação,
adaptação de transporte e estado remoto efêmero; não reimplementa locks, transições,
permissões ou cálculos como fonte final.

## 2. Stack do primeiro marco

| Camada | Escolha | Razão |
|---|---|---|
| Aplicação | Next.js 16, App Router | roteamento, layouts, build e evolução futura |
| Linguagem | TypeScript estrito | contratos explícitos na fronteira HTTP |
| Interface | React | componentes e interação declarativa |
| Estilos | Tailwind CSS + tokens CSS próprios | composição rápida sem terceirizar identidade |
| Estado remoto | TanStack Query | consulta, polling, invalidação e estados assíncronos |
| Formulários | React Hook Form + Zod | erros de campo, payload parcial e validação de formato |
| Testes locais | Vitest + Testing Library + `user-event` | comportamento de funções e componentes |
| Fronteira HTTP | MSW | simular o contrato sem acoplar ao cliente de rede |
| Testes de fluxo | Playwright | comportamento real no navegador |

Não haverá kit de componentes pronto nem Zustand no primeiro marco. A necessidade real,
e não a conveniência inicial, decidirá novas dependências.

## 3. Rotas da aplicação

```text
/administracao/entrar
/administracao
/administracao/{slug_unidade}/pedidos
/administracao/{slug_unidade}/configuracao-entrega
/administracao/{slug_unidade}/cardapio
```

Comportamento de `/administracao`:

- sem sessão: encaminhar para `/administracao/entrar`;
- uma unidade ativa: encaminhar para a fila dessa unidade;
- várias unidades ativas: mostrar escolha explícita;
- nenhuma unidade ativa: mostrar estado sem acesso e permitir sair.

O `slug_unidade` da URL é comparado aos vínculos da sessão antes de montar a tela, mas o
backend revalida a autorização em toda chamada.

## 4. Estrutura

### Estrutura executável até M6

```text
src/
├── app/
│   ├── administracao/
│   │   ├── [slug_unidade]/
│   │   │   ├── cardapio/page.tsx
│   │   │   ├── configuracao-entrega/page.tsx
│   │   │   └── pedidos/page.tsx
│   │   ├── entrar/page.tsx
│   │   └── page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── dominios/
│   ├── autenticacao/
│   ├── cardapio/
│   ├── configuracao-entrega/
│   ├── pedidos/
│   └── unidades/
├── infraestrutura/
│   ├── ambiente/
│   ├── api/
│   └── consultas/
├── provedores/
└── testes/msw/
e2e/
.github/workflows/qualidade.yml
```

A base já prova roteamento, semântica, tokens, origem da API, cliente HTTP, erro
normalizado, sessão, CSRF, entrada, retomada, saída, unidade única, escolha entre
unidades, bloqueio de `slug` inválido, navegação por papel, fila FIFO, polling,
transições, cancelamento por papel, configuração de atendimento/frete/estimativas,
cardápio hierárquico com CRUD e disponibilidade, rascunhos protegidos, testes locais,
E2E desktop/celular, axe e build. Pedidos, entrega e cardápio consomem contratos
administrativos publicados pelo backend.

### Evolução por domínio

A árvore seguinte será criada incrementalmente por TDD. Nomes representam
responsabilidade, não
uma obrigação de gerar diretórios vazios.

```text
src/
├── app/
│   ├── administracao/
│   │   ├── (publico)/entrar/page.tsx
│   │   ├── (autenticado)/layout.tsx
│   │   ├── (autenticado)/page.tsx
│   │   └── (autenticado)/[slug_unidade]/
│   │       ├── pedidos/page.tsx
│   │       ├── configuracao-entrega/page.tsx
│   │       └── cardapio/page.tsx
│   ├── layout.tsx
│   └── globals.css
├── componentes/
│   ├── estrutura-painel/
│   └── primitivas/
├── dominios/
│   ├── autenticacao/
│   ├── unidades/
│   ├── pedidos/
│   ├── configuracao-entrega/
│   └── cardapio/
├── infraestrutura/
│   ├── api/
│   └── consultas/
├── provedores/
└── testes/
    ├── msw/
    └── fabricas/
e2e/
```

Cada domínio pode conter componentes, tipos, esquemas, consultas e testes próprios. Só
elementos comprovadamente compartilhados sobem para `componentes/` ou
`infraestrutura/`.

## 5. Limites das camadas

### `app/`

Define rotas, layouts, metadados e composição. Páginas não acumulam cliente HTTP,
normalização de erro e regras de formulário.

### `dominios/`

Expressa o vocabulário do Belô Café. Cada domínio adapta seus DTOs para modelos de
apresentação apenas quando isso reduz ambiguidade real.

### `infraestrutura/api/`

Contém um cliente fino sobre `fetch`:

- origem da API validada por ambiente;
- `credentials: "include"` sempre;
- serialização JSON;
- leitura do cookie CSRF somente no navegador;
- cabeçalho `X-CSRFToken` em mutações;
- normalização do envelope de erro;
- suporte a cancelamento por `AbortSignal`;
- nenhuma repetição automática de mutações.

Não contém regra de domínio, toast ou redirecionamento. A camada consumidora decide como
apresentar cada falha.

### `infraestrutura/consultas/`

Centraliza o `QueryClient`, política de retry e construtores de chaves. Não centraliza
todas as consultas num arquivo único.

### `componentes/primitivas/`

Reúne somente primitivas acessíveis realmente reutilizadas: botão, campo, diálogo,
mensagem de estado e similares. Componentes de pedido ou cardápio permanecem em seu
domínio.

## 6. Componentes de servidor e de cliente

Layouts e páginas permanecem Server Components por padrão. Interação, consultas com
cookies do navegador, formulários e polling ficam em ilhas Client Components.

O painel não tentará validar a sessão apenas em middleware ou duplicar o cookie HttpOnly
no servidor do Next.js. O shell autenticado consulta `/api/autenticacao/sessao/`, trata o
estado inicial e protege a experiência; a segurança final continua no backend.

Se a topologia futura permitir um BFF seguro e justificar hidratação no servidor, isso
será uma decisão arquitetural nova. O primeiro marco mantém a fronteira direta e
observável entre navegador e API.

## 7. Modelo de autenticação

```mermaid
sequenceDiagram
    participant U as Pessoa
    participant F as Frontend
    participant A as API
    F->>A: GET /api/autenticacao/csrf/ + credentials
    A-->>F: 200 + cookie csrftoken
    U->>F: identificador e senha
    F->>A: POST /entrar/ + X-CSRFToken
    A-->>F: 200 + sessão + CSRF rotacionado
    F->>A: GET /sessao/
    A-->>F: usuário + unidades ativas
    F-->>U: unidade única ou seletor
```

Na recarga, o frontend consulta diretamente a sessão. Um `401 NAO_AUTENTICADO` limpa o
cache em memória e conduz à entrada. O logout usa o CSRF corrente, aguarda `204`, limpa
o cache e só então conclui a navegação.

## 8. Tipos de transporte

Os DTOs espelham o contrato em português. Exemplos conceituais:

```ts
type PapelUnidade = "admin_geral" | "gerente_unidade" | "atendente";

type EstadoPedido =
  | "criado"
  | "confirmado"
  | "em_preparo"
  | "pronto"
  | "concluido"
  | "cancelado";

type DetalheValidacao =
  | string
  | DetalheValidacao[]
  | { [campo: string]: DetalheValidacao };

interface ErroApi {
  status: number;
  codigo: string;
  mensagem: string;
  campos?: Record<string, DetalheValidacao>;
}
```

Os nomes completos estão no contrato do backend. Valores como `preco`, `subtotal`,
`taxa_entrega` e `total` continuam strings decimais até a formatação de exibição. Não se
converte dinheiro para ponto flutuante para editar ou reenviar.

## 9. Chaves e ciclo de consultas

Formato planejado:

```ts
["sessao"]
["pedidos", slug_unidade, { estado }]
["configuracao-entrega", slug_unidade]
["cardapio-administrativo", slug_unidade]
```

Regras:

- toda consulta administrativa por unidade inclui `slug_unidade`;
- filtros serializáveis entram na chave;
- troca de unidade desmonta os observadores anteriores e nunca mostra dados antigos
  como se fossem da nova unidade;
- logout remove todo o cache;
- respostas não são persistidas em disco.

### Fila operacional

- `refetchInterval`: 10 segundos com a aba visível;
- polling em segundo plano: desativado;
- refetch em foco e reconexão: ativado;
- botão de atualização manual: disponível;
- última sincronização: apresentada;
- polling pausado durante estado offline e retomado na reconexão.

A pausa em aba oculta evita tráfego sem pessoa observando; ao retornar, a consulta é
refeita imediatamente. A política pode ser medida em operação antes de qualquer redução
do intervalo.

### Mutações

Mutações aguardam confirmação do servidor e desabilitam repetição da mesma ação enquanto
estão em curso. No sucesso:

- transição de pedido atualiza o item retornado e invalida a fila afetada;
- configuração invalida sua consulta;
- criação, edição ou remoção de cardápio invalida o cardápio administrativo;
- disponibilidade invalida também o futuro cardápio público quando ele existir.

No erro, a interface preserva o estado anterior e expõe a mensagem adequada. Nenhuma
mutação crítica tem retry automático.

## 10. Autorização na interface

| Capacidade | `atendente` | `gerente_unidade` | `admin_geral` |
|---|---:|---:|---:|
| Consultar fila | sim | sim | sim |
| Avançar estado operacional | sim | sim | sim |
| Cancelar pedido `criado` | não | sim | sim |
| Consultar/alterar entrega | não | sim | sim |
| Gerir cardápio | não | sim | sim |

Navegação e ações não autorizadas são omitidas para reduzir ruído, mas um `403` real é
tratado sem encerrar a sessão. A matriz serve à experiência; não substitui o backend.

## 11. Estados transversais

Toda tela define:

- carregamento inicial com estrutura estável;
- atualização em segundo plano sem bloquear leitura;
- vazio legítimo com explicação contextual;
- offline com dados antigos claramente marcados, quando existirem;
- erro recuperável com nova tentativa;
- sessão expirada;
- sem permissão;
- recurso não encontrado;
- conflito de domínio;
- sucesso confirmado.

O limite de erro do Next.js trata falhas inesperadas. Erros esperados da API permanecem
no fluxo da tela e não viram exceções genéricas.

## 12. Observabilidade sem exposição

Em desenvolvimento, erros técnicos podem registrar método, rota abstrata, status e
código do erro. Nunca registrar cookies, senha, telefone, endereço, observações ou corpo
completo do pedido. Um futuro serviço de observabilidade exigirá política de
sanitização, consentimento e retenção antes de receber dados.

## 12-A. Site público

Implementado em 16 de agosto de 2026, com renderização deliberadamente diferente do
painel. Detalhes e justificativas em D-FE-016 a D-FE-020.

```text
src/app/
├── layout.tsx                  raiz mínima: idioma, fontes, folha global, atalho
├── (publico)/
│   ├── layout.tsx              metadata indexável e viewport próprias
│   ├── publico.css             folha do site público
│   ├── page.tsx                entrada editorial das duas casas
│   └── [slug_unidade]/
│       ├── layout.tsx          valida o slug e provê o carrinho
│       ├── page.tsx            cardápio
│       ├── @sobreposicao/
│       │   ├── default.tsx
│       │   └── (.)produto/[produto_id]/page.tsx
│       ├── produto/[produto_id]/page.tsx
│       └── carrinho/page.tsx
└── administracao/
    ├── layout.tsx              metadata noindex + ProvedorConsultas
    └── ...
```

O layout raiz retém apenas o que é comum. Antes, ele aplicava metadata de painel,
`robots: { index: false }` e `ProvedorConsultas` ao aplicativo inteiro; um site público
herdando isso seria não indexável e carregaria TanStack Query sem uso.

| Aspecto | Painel | Site público |
|---|---|---|
| Renderização | cliente com TanStack Query | Server Components |
| Autenticação | sessão + CSRF | anônimo |
| Cache | memória efêmera, `no-store` | `revalidate` de 60 s |
| Indexação | `noindex` | indexável |
| Contexto principal | tablet | celular |
| Origem da API | `NEXT_PUBLIC_ORIGEM_API` | `ORIGEM_API_SERVIDOR` |

Leituras que carregam `aberto_agora` não são cacheadas: `/api/unidades/` e
`/informacoes/` usam `no-store`, enquanto `/cardapio/` e `/produtos/{id}/` mantêm os 60
segundos. Isso evita reimplementar a regra de expediente no navegador e, de quebra,
impede que a entrada seja pré-renderizada na build, quando a API não existe.

O domínio `perfil-publico` cobre a tela administrativa de endereço e expediente em
`/administracao/{slug_unidade}/perfil-publico`, visível apenas para `admin_geral` e
`gerente_unidade`. `unidades-publicas` guarda a apresentação editorial das casas e a
tradução do estado operacional em texto.

Domínios acrescentados: `cardapio-publico` (tipos, leitura, seleção de adicionais,
montagem, slot de foto), `carrinho` (reducer, persistência, provedor, revalidação,
painel) e `unidades-publicas` (conteúdo editorial das casas). `dinheiro` centraliza a
aritmética em centavos usada pelas duas áreas.

## 13. Fronteiras futuras

Permanecem fora da árvore:

- checkout e criação pública de pedidos;
- pagamento, webhook, QR Code e estorno;
- acompanhamento público do pedido;
- promoções e relatórios adicionais ao financeiro;
- upload e transformação de imagens;
- offline-first/PWA.

Essas capacidades não devem gerar módulos vazios nem tipos especulativos. O carrinho não
oferece caminho de finalização enquanto o checkout não existir, e um teste trava essa
ausência.

A impressão da fila usa os snapshots já autorizados da API. `ComandaTermica` projeta o
pedido em papel de 80 mm; `useImpressaoPedidos` serializa solicitações em memória e
monta uma superfície de impressão isolada via portal. O disparo automático pertence ao
sucesso de `confirmado -> em_preparo` iniciado nesta estação, nunca ao polling. Não há
persistência de comandas, endpoint novo nem confirmação de impressão física pelo browser.
Configuração e limites estão em [`IMPRESSAO.md`](IMPRESSAO.md).

O histórico usa uma rota própria por unidade e os módulos `api-historico` e
`painel-historico` no domínio de pedidos. Consulta resumos paginados e carrega o
detalhe somente quando aberto; filtros e página ficam na URL, dados pessoais
somente no cache em memória, descartado ao desmontar. Não participa do polling.
A segunda via reutiliza a superfície térmica com identificação de histórico e
revalida o acesso na API antes da solicitação. Contrato: [HISTORICO-PEDIDOS.md](HISTORICO-PEDIDOS.md).

## 14. Definition of Done arquitetural

- rotas administrativas têm unidade explícita;
- cliente HTTP cobre sessão, CSRF, `credentials` e erros por testes;
- Query Keys provam isolamento entre duas unidades;
- não existe token ou payload sensível persistido;
- permissões de interface correspondem ao contrato atual;
- dinheiro preserva representação decimal;
- cada domínio tem testes comportamentais antes do código;
- build, lint, tipagem, testes locais e E2E passam;
- documentos refletem exatamente o que foi implementado.
