# LiveMenu BH atualizado — 09/09/2026

O catálogo de BH acompanha a fonte pública consultada em 09/09/2026: 151 produtos,
24 categorias e 129 produtos com foto. Os outros 22 também não têm foto no LiveMenu.
SP conserva seus dados e imagens; as recomendações seguem ativadas somente em BH.

Foram baixadas onze fotos ausentes e substituídas as de Burrata da Casa e Creme
Brulée. Os treze arquivos têm nomes versionados em `public/cardapio/bh`, evitando
reutilizar URLs antigas em cache. Os downloads, URLs e hashes estão no
[recibo de atualização](evidencias-livemenu/atualizacao-aplicada.json).
As demais 116 fotos foram consideradas equivalentes na auditoria de composição.
As 129 imagens atuais foram decodificadas integralmente sem erro; os hashes das
treze novas coincidem com os downloads conferidos.

A descrição da Burrata foi atualizada para a receita gratinada com tomate, castanha
de caju e pesto. O nome da Salada Especial Com Hamburguer Falafel foi corrigido no
backend preservando seu ID. Não houve reajuste: os 151 valores-base e os 91 valores
de opções já coincidiam com a origem.

O frontend apresenta volume e seção na lista e a ficha complementar no detalhe.
Bowls/omelete mostram o menor preço de montagem calculado pelo servidor. Quatro
componentes do executivo e dois espumantes sem opção ativa aparecem com explicação,
sem venda avulsa. O carrinho sinaliza linhas antigas desses produtos, não os recomenda
e rejeita a inclusão se a consulta atual retornar a restrição.

## Verificação

- 677 testes Vitest, lint, tipagem e build aprovados na atualização.
- Matriz refeita com o catálogo corrigido: 151 contextos e 11.476 pares com repetição,
  todos com três sugestões distintas e nenhum produto já presente.
- 151 resumos e 151 detalhes conferidos por HTTP no Django local após a migração e
  semeadura exclusiva de BH. Nenhum produto criado/removido; ID da salada e registros
  de SP preservados; reaplicação sem alterações.
- As 129 URLs de imagem do Next responderam por HTTP com bytes iguais aos arquivos.
- A bateria Playwright usa API falsa. A conferência HTTP real acima verifica catálogo,
  metadados, fotos vinculadas e restrições, sem criar pedidos ou validar pagamentos.

```bash
node scripts/atualizar-fixture-bh.mjs ../belocafe-backend/cardapio/dados/cardapio_belo_cafe.json
node scripts/verificar-fotos-bh.mjs
node scripts/auditar-sugestoes-bh.mjs
npm run verify
```

Capas, banners e logo raster do LiveMenu são elementos da apresentação daquela
plataforma, separados das fotos de produtos. A atualização preserva a identidade e
o layout próprios do Belô. Ela não representa implantação em um servidor externo.

## Encerramento da validação local

A rodada completa de E2E após as correções do LiveMenu foi interrompida em
09/09/2026 para liberar a estação, após relato de travamentos pelo responsável.
Ela não é contabilizada como aprovação completa. Testes unitários, lint, tipos,
build e conferências de catálogo/imagens anteriores à interrupção passaram.
A conclusão da regressão completa fica no GitHub Actions.

Os testes e containers Belô iniciados nesta rodada foram encerrados. Vitest local
passa a usar um worker sem paralelismo entre arquivos; vídeo Playwright fica no CI.
Regras: [VALIDACAO-LOCAL.md](VALIDACAO-LOCAL.md).
