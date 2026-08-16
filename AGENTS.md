# Regras de trabalho — belocafe-frontend

Este repositório é desenvolvido de forma independente dentro do workspace
`ProjetoBeloDelivery`.

## Fontes de orientação

1. As instruções explícitas mais recentes do responsável pelo projeto prevalecem.
2. [`docs/DECISOES.md`](docs/DECISOES.md) registra as decisões vigentes.
3. [`CLAUDE.md`](CLAUDE.md) reúne invariantes técnicas do frontend, exceto onde for
   superado pelas decisões vigentes.
4. Arquitetura e segurança ficam em [`docs/`](docs/).

## TDD obrigatório

Todo código de aplicação segue Red, Green, Refactor:

1. escrever primeiro o teste e confirmar a falha pelo motivo esperado;
2. implementar apenas o necessário para o teste passar;
3. refatorar mantendo toda a suíte verde.

Toda correção de bug começa por um teste que reproduz a falha. Testes devem verificar
comportamento, não detalhes internos de implementação.

## Linguagem do código

Domínio, componentes, funções, variáveis, campos, estados, payloads e rotas próprias usam
português brasileiro claro. Identificadores não usam acentos; comentários, mensagens e
documentação usam acentuação correta em UTF-8. Convenções impostas por TypeScript,
Next.js, React, bibliotecas e protocolos externos permanecem no formato original quando
necessário.

O mesmo conceito deve ter o mesmo nome na interface, API, testes e documentação.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
