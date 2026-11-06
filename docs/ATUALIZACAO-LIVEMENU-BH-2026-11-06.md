# Fotos e catálogo de BH — 06/11/2026

A atualização usa a API pública do LiveMenu consultada em 06/11/2026. As 32
exclusões solicitadas anteriormente continuam aplicadas por identificador, inclusive
às receitas que receberam novos nomes. SP conserva seus dados e imagens.

- 127 produtos no catálogo versionado, dos quais 116 têm foto na origem.
- 115 arquivos WebP novos em `public/cardapio/bh`; as duas posições de Chaufa Veggie
  compartilham a mesma imagem. As URLs são versionadas pelo conteúdo e pela data.
- Todos os arquivos foram baixados do CDN da fonte e decodificados integralmente.
  As dimensões publicadas foram mantidas; não houve recorte, ampliação ou geração.
- Os 11 produtos sem foto na origem continuam sem foto.
- A fonte bruta tem 151 produtos e 139 fotos. Os downloads originais de todos os
  produtos e de sete imagens de seção foram guardados na pasta privada da operação.
- Nomes, descrições, preços, volumes, fichas e grupos de montagem vêm do backend.
  O identificador da fonte é metadado de conferência e não aparece na interface.

O recibo [atualizacao-20261106.json](evidencias-livemenu/atualizacao-20261106.json)
registra cada foto, URL, dimensões e hashes do original e do WebP. O verificador de
fotos confronta todos os 116 vínculos. A matriz de recomendações foi regenerada:
127 contextos e 8.128 combinações, sem falhas.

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
