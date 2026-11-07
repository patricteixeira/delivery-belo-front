# Fotos e catálogo de BH — 06/11/2026

A atualização usa a API pública do LiveMenu consultada em 06/11/2026, com os
ajustes solicitados em 07/11. A Tostada Probiótica e a Salada Belô Fresh entram no
cardápio de BH. A salada é a única reinserção entre as 32 exclusões anteriores.

- 123 produtos no catálogo versionado, dos quais 113 têm foto na origem.
- 112 arquivos WebP novos em `public/cardapio/bh`. As duas posições de Chaufa Veggie
  compartilham a mesma imagem. As URLs são versionadas pelo conteúdo e pela data.
- Todos os arquivos foram baixados do CDN da fonte e decodificados integralmente.
  As dimensões publicadas foram mantidas; não houve recorte, ampliação ou geração.
- A fonte tem 10 produtos sem foto entre os itens do catálogo.
- A fonte bruta tem 151 produtos e 139 fotos. Os downloads originais de todos os
  produtos e de sete imagens de seção foram guardados na pasta privada da operação.
- Nomes, descrições, preços, volumes, fichas e grupos de montagem vêm do backend.
  O identificador da fonte é metadado de conferência e não aparece na interface.

O recibo [atualizacao-20261106.json](evidencias-livemenu/atualizacao-20261106.json)
registra cada foto, URL, dimensões e hashes do original e do WebP. O verificador de
fotos confronta todos os 113 vínculos. A matriz de recomendações cobre 123
contextos e 7.626 combinações sem falhas.

A auditoria de dependências já estava bloqueada por `minimatch` na cadeia de
desenvolvimento do lint. Foi aplicado um override restrito à dependência de
`@typescript-eslint/typescript-estree`, com `minimatch` 11.0.1, versão corrigida
indicada no [aviso oficial](https://github.com/advisories/GHSA-g3hv-75wg-m249).
A auditoria completa retornou zero vulnerabilidades. A exceção antiga não foi
prorrogada e os critérios da auditoria permanecem iguais.

Verificações locais: 172 testes focados, lint, auditoria, integridade de todas as
fotos e matriz de recomendações aprovados. A suíte completa, a build e o navegador
ficam no GitHub, conforme a regra de uso leve da estação. Publicação de imagens e
conferência do banco online têm evidências próprias no workspace de operação.
