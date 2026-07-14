# Segurança — belocafe-frontend

O que o frontend precisa fazer certo para não abrir brechas. A defesa mais importante já é
arquitetural: **o frontend não decide nada de valor** — o backend é a autoridade. Aqui
estão os cuidados específicos do cliente.

> Regra de ouro: **validação no cliente é UX, não segurança.** Formato, máscara e feedback
> visual ajudam o usuário; a decisão final (preço, disponibilidade, validade, estado) é
> sempre do servidor, que revalida tudo.

---

## 1. Nada de segredo no frontend

- **`NEXT_PUBLIC_*` vai para o bundle e é público.** Só coloque aí o que pode ser lido por
  qualquer pessoa: essencialmente `NEXT_PUBLIC_API_URL`.
- **Tokens do gateway (Mercado Pago), token da Meta e credenciais do R2 vivem SÓ no
  backend.** Nunca chegam ao cliente. Se você precisou de um segredo no frontend, o
  desenho está errado — a operação sensível pertence ao backend.
- Nenhuma chave de API de terceiros embutida no código do cliente.

---

## 2. Autenticação por cookie de sessão

- A sessão é um **cookie do backend** (`HttpOnly`, `Secure`, `SameSite=Lax`) — o JavaScript
  não o lê nem o guarda. Não há token no `localStorage`.
- **Toda chamada autenticada** usa `credentials: "include"` para enviar o cookie.
- Frontend e backend sob o **mesmo domínio raiz** (`app.belocafe.com.br` e
  `api.belocafe.com.br`) — é o que permite o cookie de sessão atravessar. Em produção,
  cookies são `Secure` (só HTTPS).

---

## 3. CSRF

- O Django emite um cookie `csrftoken`. **Toda requisição que altera estado** (POST/PATCH
  autenticado) envia o header **`X-CSRFToken`** com esse valor.
- Centralize isso no cliente da API em `lib/` — um helper lê o cookie e injeta o header,
  para nenhuma chamada esquecer.
- O backend tem `CSRF_TRUSTED_ORIGINS` restrito ao domínio da Vercel.

---

## 4. XSS

- **Confie no escaping do React** — ele escapa por padrão. Renderize texto como texto.
- **`dangerouslySetInnerHTML` nunca com conteúdo vindo do usuário ou da API.** Se for
  inevitável para algum HTML controlado, sanitize antes.
- Descrições de produto, observações do cliente e nomes vêm de dados — trate como texto,
  não como HTML.

---

## 5. Fronteira de confiança (o que NÃO fazer no cliente)

- **Não** calcule o preço final para gravar — a tela soma `preco_delta` só para exibir; o
  servidor recalcula no checkout.
- **Não** decida se um cupom é válido — `POST /coupons/validate` mostra o desconto, mas o
  `criar_pedido` revalida na hora H.
- **Não** confirme pagamento pelo polling do navegador — a confirmação é do backend (webhook
  assinado / polling servidor→gateway). O polling do frontend só **atualiza a tela**.
- **Não** calcule frete — vem de `GET /api/{unit}/info`; o servidor recalcula no checkout.

Se a UI "esconde" um botão por papel de usuário, isso é conveniência visual — a
autorização real é verificada no backend em cada rota (`SEM_PERMISSAO` = 403).

---

## 6. Acompanhamento público

- A página `/pedido/[codigo]` é pública e o **`codigo` é a credencial** — por isso ele é um
  token aleatório, não um id sequencial. Nunca construa URLs de pedido a partir de ids.
- Ela mostra só o que o backend devolve (status, itens, total, prazo). Não exponha dados
  internos.

---

## 7. Domínios de imagem e dependências

- `next/image` com `remotePatterns` **restrito** ao domínio público do R2 — não libere
  domínios arbitrários.
- Mantenha as dependências atualizadas (Dependabot no repositório). Evite bibliotecas
  desnecessárias no bundle — cada dependência é superfície de ataque e peso.

---

## 8. Checklist de segurança do frontend (go-live)

- [ ] Nenhum segredo em `NEXT_PUBLIC_*` nem no código do cliente
- [ ] `credentials: "include"` em todas as chamadas autenticadas
- [ ] Header `X-CSRFToken` enviado em todo POST/PATCH autenticado
- [ ] Nenhum `dangerouslySetInnerHTML` com dado de usuário/API
- [ ] URLs de pedido usam `codigo_publico`, nunca id
- [ ] `remotePatterns` do `next/image` restrito ao R2
- [ ] `NEXT_PUBLIC_API_URL` apontando para o domínio final (`api.belocafe.com.br`)
- [ ] Erros de rede e estado vazio tratados no polling (sem tela quebrada)
