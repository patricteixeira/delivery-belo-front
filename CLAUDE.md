# CLAUDE.md — belocafe-frontend

> Constituição do frontend, lida no início de toda sessão. O backend
> ([`belocafe-backend`](../belocafe-backend)) é a **única fonte de verdade**; este app
> **exibe e coleta**. Quando uma regra aqui conflitar com uma ideia "mais esperta", a
> regra vence.
>
> Referência: `docs/ARQUITETURA.md`, `docs/SEGURANCA.md`.

---

## 1. O que é este projeto

Frontend do **Belô Café** — cardápio público no celular + painel operacional da equipe.
Duas unidades (BH/SP), acessadas por slug na URL (`/bh`, `/sp`).

- **Cardápio público** (`/[unit]`): navegação por categoria, página de produto com
  adicionais, carrinho persistente, checkout, acompanhamento do pedido.
- **Painel** (`/admin`): área autenticada — board de pedidos, cardápio, cupons,
  relatórios.

**Stack:** Next.js (App Router) · TypeScript · Tailwind · Zustand (carrinho) · SWR ou
React Query (polling). Deploy na Vercel.

---

## 2. A regra que rege tudo: o frontend NÃO decide nada de valor

O servidor é a autoridade de **preço, disponibilidade, validade de cupom, frete e estado**.
O frontend pode (e deve) validar **formato** e dar **feedback visual** — mas nunca é a
palavra final.

- O preço recalculado na tela do produto (soma dos `preco_delta`) é **exibição**. O preço
  de verdade é recalculado no servidor no checkout.
- A validação de cupom via `POST /coupons/validate` mostra o desconto **antes** de fechar,
  mas o `criar_pedido` revalida na hora H — nunca assuma que o desconto exibido é o que
  será gravado.
- Frete e prazo vêm de `GET /api/{unit}/info` — o frontend **exibe**, não calcula.
- **Nunca** confirme pagamento por sinal do frontend ("meu polling viu aprovado"). A
  confirmação é do backend, via webhook/polling servidor→gateway. O polling do frontend só
  **atualiza a tela**.

Se você se pegar implementando uma decisão de negócio no cliente, ela está no lugar
errado.

---

## 3. Estrutura de rotas

```
app/
├── [unit]/                 # cardápio público: /bh, /sp
│   ├── page.tsx            # listagem por categoria
│   ├── produto/[id]/       # produto com adicionais
│   └── checkout/           # dados do cliente + pagamento
├── pedido/[codigo]/        # acompanhamento público (sem login)
└── admin/                  # painel autenticado
    ├── login/
    ├── pedidos/            # board
    ├── cardapio/
    ├── promocoes/
    └── relatorios/
components/                 # UI reutilizável
lib/                        # cliente da API, tipos, helpers
```

**Público × autenticado:** tudo sob `/admin` exige sessão; o resto é público. A troca de
unidade (`/bh` ↔ `/sp`) é significativa — **limpe o carrinho** ao trocar (itens de uma
unidade não viram pedido na outra).

---

## 4. Carrinho (Zustand + persistência)

- Estado global com **Zustand**; persistência em `localStorage` via o middleware
  `persist` (uma linha) — cumpre a promessa de "carrinho persistente".
- **Guarde a unidade no carrinho** e **limpe-o se o cliente trocar de `/bh` para `/sp`**.
- Estrutura do item:
  ```ts
  { product_id, nome, preco_unit, addons: [{ addon_id, nome, preco_delta }], quantidade }
  ```
- O carrinho sobrevive a refresh e navegação — teste isso.

---

## 5. Cliente da API e autenticação

- Centralize as chamadas em `lib/` — um cliente com base em `NEXT_PUBLIC_API_URL`.
- **Toda chamada autenticada** usa `credentials: "include"` (envia o cookie de sessão) e
  o header `X-CSRFToken` lido do cookie `csrftoken`.
- Frontend e backend vivem sob o mesmo domínio raiz (`app.` e `api.belocafe.com.br`) — é
  o que faz o cookie funcionar. Detalhes em `docs/SEGURANCA.md`.
- Autorização é sempre do backend. `GET /api/auth/me` diz usuário + unidades + papel — use
  para montar o painel, mas nunca confie nisso para "esconder" dados sensíveis (o backend
  reverifica em cada rota).
- Trate os erros pelo envelope `{"erro": {"codigo", "mensagem"}}`. Mostre a `mensagem`
  quando for acionável (ex.: `VALIDACAO`, `CUPOM_INVALIDO`).

---

## 6. Data fetching e polling (ADR-005)

Sem WebSocket — polling é deliberadamente simples e suficiente neste porte. Use SWR/React
Query com `refreshInterval`:

| Tela | Intervalo |
|------|-----------|
| Board de pedidos (`/admin/pedidos`) | 10–15s |
| Status do Pix (checkout) | 3–5s |
| Acompanhamento público (`/pedido/[codigo]`) | ~15s |

- **Estado vazio e erro de rede** sempre tratados — mostre "reconectando…" em vez de
  quebrar.
- **Som de pedido novo** no board: compare os ids entre polls; se apareceu um novo → toca
  áudio + destaque. Áudio de navegador só toca após interação do usuário — coloque um
  botão "ativar som" no primeiro acesso do dia (padrão em painéis de restaurante).

---

## 7. Mobile-first

A maior parte do tráfego é mobile. **Desenvolva com o DevTools em 390px.** Alvo:
Lighthouse mobile ≥ 85 de performance na listagem. Nenhuma tela do painel pode quebrar em
tablet (o dispositivo provável da cozinha).

- Use `next/image` para as fotos do R2 — configure `remotePatterns` com o domínio do
  bucket.

---

## 8. Impressão de cupom (painel)

- Botão "Imprimir" no cartão do pedido abre `/admin/pedidos/{id}/imprimir` com layout de
  cupom: CSS `@media print`, largura **80mm**, fonte monoespaçada, itens + adicionais +
  observações + total + endereço. Chama `window.print()`.
- **O pedido nunca depende da impressão** — o cupom é projeção do que está no banco. A
  impressora térmica instalada como impressora do sistema resolve o resto.

---

## 9. Segurança (essencial — detalhes em docs/SEGURANCA.md)

- **`NEXT_PUBLIC_*` é público.** Só coloque aí o que pode aparecer no bundle
  (`NEXT_PUBLIC_API_URL`). **Nenhum segredo** — tokens de gateway/Meta e credenciais vivem
  **só no backend**.
- **Não** desative o escaping do React. `dangerouslySetInnerHTML` **nunca** com conteúdo
  vindo do usuário (XSS).
- CSRF: sempre o header `X-CSRFToken` nas chamadas autenticadas.
- Validação no cliente é **UX**, não segurança — o servidor é a autoridade.

---

## 10. Como trabalhar aqui

- **Branch por tarefa**, PR mesmo solo (previews da Vercel rodam no PR). Merge na `main`
  → deploy automático.
- `main` sempre deployável.
- Componentes pequenos e reutilizáveis; lógica de API em `lib/`, não espalhada nas telas.
- Funcional primeiro, bonito depois — o design system já dá 80% da cara. Não gaste uma
  semana em estética do board antes de ele funcionar.
