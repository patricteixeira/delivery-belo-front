# Contratos de API consumidos pelo frontend

**Base contratual:** 22 de julho de 2026, com incrementos posteriores.
**Estado revisado em 02/11/2026:** checkout de homologação/Pix falso, upload de
fotos e WhatsApp estão integrados. Meta ativo no backend, uma saudação real aceita.
Os contratos administrativos iniciais abaixo não limitam as entregas posteriores.

Este documento é uma matriz de consumo do frontend, não uma segunda autoridade do
backend. Em divergência, prevalecem código, testes e documentação do branch integrado do
backend.

## 1. Estado dos contratos

| Área | Estado no backend | Referência |
|---|---|---|
| Autenticação | implementada no branch principal | `docs/API-AUTENTICACAO.md` |
| CORS/CSRF local | validado na integração M2 | `config/settings/desenvolvimento.py` |
| Fila e transições | implementadas no branch principal | `docs/API-PEDIDOS-ADMINISTRATIVOS.md` |
| Configuração de entrega | implementada no branch principal | `docs/API-CONFIGURACAO-ENTREGA-ADMINISTRATIVA.md` |
| Cardápio administrativo | implementado no branch principal | `docs/API-CARDAPIO-ADMINISTRATIVO.md` |
| Cardápio público | implementado no branch principal | `docs/API-CARDAPIO.md` |
| Informações públicas da unidade | implementada no branch principal | `docs/API-UNIDADES.md` |
| Listagem pública de unidades | implementada no branch principal | `docs/API-UNIDADES.md` |
| Perfil público administrativo | implementado no branch principal | `docs/API-PERFIL-PUBLICO-ADMINISTRATIVO.md` |

### 1.1 Contratos públicos consumidos pelo site

Consumidos por Server Components, sem cookie, sessão ou CSRF, com a política abaixo:

```http
GET /api/unidades/                                  sem cache
GET /api/unidades/{slug_unidade}/informacoes/       sem cache
GET /api/unidades/{slug_unidade}/cardapio/          revalidação de 60 s
GET /api/unidades/{slug_unidade}/produtos/{id}/     revalidação de 60 s
```

As duas primeiras carregam `aberto_agora`, que muda com o relógio, e por isso não são
cacheadas (D-FE-022). `horarios_funcionamento` usa `dia_semana` de 0 a 6 começando na
segunda, e dia ausente significa fechado.

Exceção de frescor no carrinho (09/09/2026): a página lê `/cardapio/` com `no-store`.
A seção de sugestões está ativada somente em BH nesta etapa. A inclusão de uma
sugestão consulta `/produtos/{id}/` e `/informacoes/` diretamente
no navegador, também com `no-store`, usando os mesmos contratos públicos e o slug
atual. Não há novo endpoint, mutação remota ou mudança na política de cache da
navegação comum. Regras de inclusão: [SUGESTOES-CARRINHO.md](SUGESTOES-CARRINHO.md).

O contrato público não expõe `ativo`, `disponivel` nem `categoria_id`: o backend já
filtra o que não pode ser comprado. Por isso os tipos em
`src/dominios/cardapio-publico/tipos.ts` são distintos dos administrativos.

`chave_foto` chega no contrato, mas não existe storage nem derivação de URL. O frontend
isola isso em `resolverUrlFoto`, que devolve vazio até `NEXT_PUBLIC_BASE_FOTOS` existir.

Endereço, expediente e a listagem de unidades passaram a ser contrato do backend
(D-FE-023). Só a apresentação editorial de cada casa continua versionada no frontend.

O contrato administrativo do perfil público é
`GET/PATCH /api/administracao/unidades/{slug_unidade}/perfil-publico/`, com `endereco` e
`horarios_funcionamento`, restrito a `admin_geral` e `gerente_unidade`.

Atualização de 21/09/2026: o backend possui checkout local com gateway falso; o site
continua sem finalização até a integração do provedor real. A página de acompanhamento
de BH consome `GET /api/unidades/bh/pedidos/{codigo_publico}/`, sem cache nem cookies.
Ver [ACOMPANHAMENTO-PUBLICO.md](ACOMPANHAMENTO-PUBLICO.md).

Referências externas:

- [repositório do backend](https://github.com/patricteixeira/delivery-belo-back);
- [PR #4 integrada — configuração de entrega e cardápio](https://github.com/patricteixeira/delivery-belo-back/pull/4).

A PR #4 foi integrada ao backend em 22 de julho de 2026. Entrega e cardápio possuem
testes de fronteira, fluxos de navegador determinísticos e um aceite opt-in executado
contra o processo Django real em 31 de julho de 2026.

## 2. Convenções comuns

- base da API configurada por ambiente, sem domínio final presumido;
- `credentials: "include"` em todas as chamadas;
- `Content-Type: application/json` quando houver JSON;
- `X-CSRFToken` em `POST`, `PATCH`, `PUT` e `DELETE`;
- respostas de autenticação e administração usam `Cache-Control: no-store`;
- IDs são inteiros e `slug_unidade` é texto já fornecido pela sessão;
- dinheiro é string decimal, como `"8.50"`;
- timestamps seguem ISO 8601 com fuso;
- respostas bem-sucedidas e erros não são persistidos no navegador.

Envelope comum de erro:

```json
{
  "erro": {
    "codigo": "VALIDACAO",
    "mensagem": "Dados inválidos."
  }
}
```

Quando o backend fornecer erros por campo, o adaptador os preservará em `campos`. O
frontend não depende de texto para decidir fluxo; usa HTTP e `codigo`.

## 3. Autenticação

### Preparar CSRF

```http
GET /api/autenticacao/csrf/
```

Resposta `200`: `{"estado":"csrf_configurado"}` e cookie `csrftoken`.

### Entrar

```http
POST /api/autenticacao/entrar/
X-CSRFToken: <cookie csrftoken>
```

```json
{
  "identificador": "maria",
  "senha": "senha-informada"
}
```

O login rotaciona CSRF. O frontend relê o cookie antes da próxima mutação.

### Consultar sessão

```http
GET /api/autenticacao/sessao/
```

Login e sessão devolvem:

```json
{
  "usuario": {
    "id": 7,
    "nome_usuario": "maria",
    "nome_completo": "Maria Silva",
    "email": "maria@exemplo.com.br"
  },
  "unidades": [
    {
      "id": 1,
      "nome": "Belô Café BH",
      "slug": "bh",
      "papel": "gerente_unidade"
    }
  ]
}
```

Papéis aceitos: `admin_geral`, `gerente_unidade`, `atendente`.

### Sair

```http
POST /api/autenticacao/sair/
X-CSRFToken: <token atual>
```

Resposta `204`, sem corpo.

### Erros relevantes

| HTTP | Código | Tratamento do frontend |
|---:|---|---|
| 400 | `VALIDACAO` | apontar campos/formato |
| 401 | `CREDENCIAIS_INVALIDAS` | manter formulário e mensagem neutra |
| 401 | `NAO_AUTENTICADO` | limpar contexto em memória e entrar |
| 403 | `CSRF_INVALIDO` | reconfigurar CSRF e pedir repetição segura |
| 403 | `SEM_PERMISSAO` | preservar sessão e explicar restrição |
| 429 | `LIMITE_EXCEDIDO` | bloquear nova tentativa temporariamente |

O frontend nunca diferencia conta inexistente, inativa ou senha incorreta.

## 4. Fila administrativa

### Consultar

```http
GET /api/administracao/unidades/{slug_unidade}/pedidos/
GET /api/administracao/unidades/{slug_unidade}/pedidos/?estado=criado
```

Sem filtro, retorna `confirmado`, `em_preparo` e `pronto` em FIFO por `criado_em` e
`id`. O filtro aceita apenas `criado`, `confirmado`, `em_preparo` ou `pronto`.

Os pedidos incluem:

- `id`, `numero`, `estado`, `tipo_entrega`;
- cliente e, quando aplicável, endereço;
- observações;
- `subtotal`, `desconto`, `taxa_entrega`, `total` como strings;
- tempo estimado;
- itens e adicionais congelados em snapshots;
- criação e atualização.

O frontend não reconstrói pedidos pelo cardápio atual.

### Alterar estado

```http
PATCH /api/administracao/unidades/{slug_unidade}/pedidos/{pedido_id}/estado/
X-CSRFToken: <token atual>
```

Transições humanas:

| Origem | Destino | Papéis |
|---|---|---|
| `confirmado` | `em_preparo` | todos os três |
| `em_preparo` | `pronto` | todos os três |
| `pronto` | `concluido` | todos os três |

Gerente ou administrador pode cancelar somente `criado`, com `motivo` obrigatório.
Atendente não pode cancelar. Nenhum papel pode executar `criado -> confirmado` nem
cancelar estado já confirmado nesta etapa.

Resposta `200`: representação completa atualizada do pedido.

### Erros adicionais

| HTTP | Código | Significado |
|---:|---|---|
| 404 | `NAO_ENCONTRADO` | unidade indisponível ou pedido fora do escopo |
| 409 | `TRANSICAO_INVALIDA` | salto, repetição ou ação reservada ao pagamento |

Conflito preserva o cartão anterior, mostra que o estado pode ter mudado e força nova
leitura.

## 5. Configuração administrativa de entrega

Somente `admin_geral` e `gerente_unidade`.

```http
GET   /api/administracao/unidades/{slug_unidade}/configuracao-entrega/
PATCH /api/administracao/unidades/{slug_unidade}/configuracao-entrega/
```

Representação completa:

```json
{
  "aceita_retirada": true,
  "aceita_entrega": true,
  "modo_frete": "por_faixa",
  "valor_frete": "0.00",
  "faixas_frete": [
    {"ate_subtotal": "50.00", "valor": "8.00"},
    {"ate_subtotal": "100.00", "valor": "4.00"}
  ],
  "tempo_estimado_retirada_min": 20,
  "tempo_estimado_entrega_min": 50
}
```

O `PATCH` é parcial, mas o estado final precisa ser coerente:

- `fixo`: valor não negativo e faixas vazias;
- `gratis`: `valor_frete` igual a `0.00` e faixas vazias;
- `por_faixa`: `valor_frete` igual a `0.00`, ao menos uma faixa, limites únicos;
- tempos entre 1 e 1440 minutos;
- valores monetários não negativos.

Alterações só afetam pedidos novos; o frontend não promete recalcular pedidos existentes.

## 6. Cardápio administrativo

Somente `admin_geral` e `gerente_unidade`. A leitura integral inclui inativos e
indisponíveis.

```http
GET /api/administracao/unidades/{slug_unidade}/cardapio/
```

Base das rotas CRUD:

```text
/api/administracao/unidades/{slug_unidade}
```

| Recurso | Coleção | Detalhe |
|---|---|---|
| Categoria | `/categorias/` | `/categorias/{id}/` |
| Produto | `/produtos/` | `/produtos/{id}/` |
| Grupo de adicionais | `/grupos-adicionais/` | `/grupos-adicionais/{id}/` |
| Adicional | `/adicionais/` | `/adicionais/{id}/` |

Coleções aceitam `GET` e `POST`; detalhes aceitam `GET`, `PATCH` e `DELETE`.

### Formatos essenciais

```ts
interface Categoria {
  id: number;
  nome: string;
  ordem: number;
  ativo: boolean;
}

interface Produto {
  id: number;
  categoria_id: number;
  nome: string;
  descricao: string;
  preco: string;
  chave_foto: string;
  ordem: number;
  ativo: boolean;
  disponivel: boolean;
}

interface GrupoAdicional {
  id: number;
  produto_id: number;
  nome: string;
  minimo_selecoes: number;
  maximo_selecoes: number;
}

interface Adicional {
  id: number;
  grupo_id: number;
  nome: string;
  acrescimo_preco: string;
  disponivel: boolean;
}
```

Relações devem pertencer à unidade da URL. `ativo` representa publicação editorial;
`disponivel`, interrupção temporária. Um `PATCH` parcial permite alternância rápida.

Excluir categoria com produtos responde `409 RECURSO_EM_USO`. Upload de foto foi
adicionado posteriormente para BH; validação e rotas estão no
[contrato do backend](https://github.com/patricteixeira/delivery-belo-back/blob/main/docs/FOTOS-PRODUTOS.md).

## 7. Matriz de cache e retry

| Operação | Cache em disco | Retry automático | Invalidação no sucesso |
|---|---:|---:|---|
| sessão | não | uma tentativa transitória, nunca em 401/403 | todo cache no logout |
| fila GET | não | limitada para rede/5xx | — |
| transição PATCH | não | nunca | fila da unidade |
| configuração GET | não | limitada para rede/5xx | — |
| configuração PATCH | não | nunca | configuração da unidade |
| cardápio GET | não | limitada para rede/5xx | — |
| CRUD do cardápio | não | nunca | cardápio da unidade |

## 8. Fronteiras atuais

Checkout, consulta/renovação de Pix falso e confirmação simulada estão na
[homologação](HOMOLOGACAO.md); acompanhamento em
[ACOMPANHAMENTO-PUBLICO.md](ACOMPANHAMENTO-PUBLICO.md), financeiro em
[FINANCEIRO.md](FINANCEIRO.md) e ajustes de itens pagos em
[OPERACAO-COZINHA.md](OPERACAO-COZINHA.md). Fotos administrativas são permitidas em BH.
Não existe pagamento comercial integrado. Webhooks e chamadas à Meta são fronteiras
do servidor; o navegador não recebe segredos nem confirma pagamento por conta própria.

## 9. Comanda térmica reutiliza o contrato de pedidos

Impressão manual usa `PedidoAdministrativo` da fila autenticada da unidade. O disparo
após aceite usa a resposta de sucesso do PATCH de estado, sem recalcular preços ou
buscar nomes no cardápio atual. Não cria rota pública, arquivo de cliente no servidor,
estado `impresso` nem outra mutação. A falha de impressão não desfaz o aceite.

## 10. Histórico administrativo

`GET /api/administracao/unidades/{slug_unidade}/pedidos/historico/` recebe `inicio`,
`fim`, `estado`, `numero` e `pagina`. Retorna resumos e paginação fixa de 20 registros.
`GET /api/administracao/unidades/{slug_unidade}/pedidos/historico/{pedido_id}/`
retorna snapshots completos e eventos com motivo de cancelamento quando registrado.
As duas rotas exigem vínculo operacional ativo e não permitem escrita.

A segunda via usa o detalhe recém-consultado, identifica estado e histórico e não
dispara preparo. Cache somente em memória, descarte ao desmontar e tratamento de
sessão seguem [HISTORICO-PEDIDOS.md](HISTORICO-PEDIDOS.md).

[Atualização vigente 05/10/2026: disponibilidade, ajustes, revisão e devoluções](OPERACAO-COZINHA.md). As seções históricas de contratos ausentes são superadas pelo checkout de homologação, envio de fotos e ajustes documentados nas decisões posteriores.

## 11. Bot de WhatsApp (BH)

| Método e rota | Consumidor | Observações |
|---|---|---|
| `POST /api/administracao/unidades/{slug}/pedidos/{id}/desfazer-transicao/` | fila | corpo `{ "evento_id": number }`; 409 `TRANSICAO_INVALIDA` quando o prazo acabou |
| `POST /api/unidades/bh/pedidos/{codigo_publico}/whatsapp/` | acompanhamento | CSRF + cookies da mesma origem; 201 `{ "url": string }`; 403 `SEM_PERMISSAO` fora do aparelho da compra; 409 se já ligado |
| `GET\|POST /api/administracao/unidades/bh/whatsapp-simulado/mensagens/` | simulador | gestão de BH e `CANAL_WHATSAPP=falso`; Meta retorna 404; `?numero=`; POST `{ numero, texto }`; resposta `{ mensagens: [{ direcao, texto, momento, estado }] }` |

Campos novos: `PedidoAdministrativo.transicao_desfazivel` (`{ evento_id, expira_em }`
ou `null`), estado `saiu_para_entrega` e, no acompanhamento público,
`whatsapp_vinculado: boolean`.

O código de vínculo é solicitado com cookie assinado do aparelho da compra. A URL
retornada abre `wa.me` no canal Meta; o cliente envia a mensagem para comprovar o
número. Não envia ao telefone digitado no formulário. O aceite real atual é de uma
saudação; vínculo e avisos dos pedidos ainda precisam de teste. [Contrato e limites](WHATSAPP.md).
