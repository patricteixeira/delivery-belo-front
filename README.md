# Belô Café — frontend

Frontend Next.js do site público e do painel operacional. Consome a API do [belocafe-backend](https://github.com/patricteixeira/delivery-belo-back). O [índice técnico](docs/README.md) reúne contratos, testes e guias de manutenção.

## Site e painel

- A entrada `/` apresenta as casas. Os cardápios ficam em `/bh` e `/sp`, com detalhe de produto e carrinho por unidade.
- BH tem checkout em `/bh/finalizar` e acompanhamento em `/bh/pedido/{codigo_publico}`. O botão de finalizar e a rota exigem `NEXT_PUBLIC_AMBIENTE=homologacao`. A abertura em produção ainda requer ajuste e teste. [Homologação](docs/HOMOLOGACAO.md)
- A equipe entra por `/administracao/entrar`. O painel usa sessão Django, CSRF e vínculo por unidade. Pedidos, cozinha, histórico, cardápio, perfil e financeiro aparecem conforme papel e unidade. [Contratos da API](docs/CONTRATOS-API.md)
- Na estação `/administracao/bh/cozinha`, comanda térmica e aviso sonoro acompanham a fila. O som fica ligado por padrão nesta versão e oferece liberação manual se o navegador bloquear a reprodução. [Operação da cozinha](docs/OPERACAO-COZINHA.md) · [Instalação da Epson](docs/IMPRESSAO.md)

## Instalação local

Use Node.js `24.14.1` e npm `11.11.0`. Suba a [API Django](https://github.com/patricteixeira/delivery-belo-back/blob/main/docs/DESENVOLVIMENTO.md) para testar o fluxo integrado.

```powershell
nvm use
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Abra `http://localhost:3000` para o site ou `http://localhost:3000/administracao` para o painel. Use a mesma família de host nos testes de cookies, como `localhost` no frontend e na API.

| Variável | Uso |
| --- | --- |
| `NEXT_PUBLIC_ORIGEM_API` | Origem que o navegador usa para a API. Fixada na compilação. |
| `ORIGEM_API_SERVIDOR` | Origem opcional para leitura pública em componentes de servidor. Assume a origem pública quando ausente. |
| `NEXT_PUBLIC_BASE_FOTOS` | Base pública de fotos, como `/cardapio` para os arquivos locais. |
| `NEXT_PUBLIC_AMBIENTE` | `desenvolvimento` para uso local normal. Use `homologacao` para exercitar o checkout com uma API de teste compatível. |

As origens aceitam HTTP ou HTTPS, sem credencial, caminho, consulta ou fragmento. Variáveis com prefixo `NEXT_PUBLIC_` ficam acessíveis ao navegador.

## Verificação e manutenção

| Comando | Finalidade |
| --- | --- |
| `npm run lint` e `npm run typecheck` | ESLint e TypeScript |
| `npm test` | Vitest em execução única |
| `npm run build` | Build de produção |
| `npx playwright install chromium` | Instala o navegador dos testes |
| `npm run test:e2e` | Playwright em celular, tablets e desktop |
| `npm run verify` | Lint, tipagem, suíte, build e E2E |
| `npm run auditar:dependencias` | Auditoria de dependências do CI |

O E2E sobe o Next e `e2e/servidor-api-falso.mjs` para as requisições dos componentes de servidor. O Playwright também pode simular as requisições do navegador. [Matriz de testes](docs/TESTES.md) · [Validação local](docs/VALIDACAO-LOCAL.md)

Consulte [a arquitetura](docs/ARQUITETURA.md) para localizar domínios e fronteiras de dados, e [a referência de tipografia](docs/TIPOGRAFIA.md) para manter os arquivos Synapsis. As regras de contribuição e TDD estão em [AGENTS.md](AGENTS.md).
