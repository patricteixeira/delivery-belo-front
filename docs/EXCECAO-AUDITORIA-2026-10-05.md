# Registro histórico da exceção de desenvolvimento

A exceção expirou em 05/11/2026 UTC. Em 12/11/2026, o comando
`npm run auditar:dependencias` passou com o lockfile atual. A lógica do script
recusa a exceção após o vencimento.

Em 05/10/2026, o CI passou a bloquear `braces@3.0.3` por
[GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm), revisado
em 02/10. O registro e o npm não oferecem versão corrigida. A correção automática
proposta pelo npm regride o lint do Next 16 para Next 14 e não é compatível com o projeto.

A cadeia é `eslint-config-next → @next/eslint-plugin-next → fast-glob → micromatch
→ braces`, somente de desenvolvimento. No plugin instalado, `fast-glob` processa
`settings.next.rootDir` da configuração do lint; o projeto não configura esse glob
nem recebe padrões de clientes. A imagem de execução copia apenas o standalone
do Next. `npm audit --omit=dev --audit-level=low` permanece obrigatório e sem exceções.

O risco residual é negação de serviço no lint caso se introduzam padrões profundamente
aninhados nessa configuração. A publicação aceita temporariamente esse risco restrito
para não rebaixar o framework nem desligar a auditoria inteira.

`npm run auditar:dependencias` verifica a auditoria de produção e o relatório completo.
Só aceita esse URL de advisory, nesses cinco pacotes, quando **todos** os caminhos
afetados estão marcados `dev: true` no lockfile. Qualquer outro aviso, instalação em
produção, relatório inválido, dependência desconhecida ou falha de rede bloqueia.
Testes reproduzem essas restrições. A exceção vence em **05/11/2026 UTC** e não se
prorroga automaticamente. Retirar assim que houver versão corrigida compatível.
