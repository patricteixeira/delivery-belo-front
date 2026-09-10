import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const referencia = JSON.parse(readFileSync(resolve(raiz, "src/testes/fixtures/catalogo-bh-publicado.json"), "utf8"));

function carregarDominio(caminho, dependencias = {}) {
  const modulo = { exports: {} };
  const codigo = ts.transpileModule(readFileSync(resolve(raiz, caminho), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(codigo, {
    exports: modulo.exports,
    module: modulo,
    require(nome) {
      if (!(nome in dependencias)) throw new Error(`Dependência não prevista na auditoria: ${nome}`);
      return dependencias[nome];
    },
  });
  return modulo.exports;
}

const dinheiro = carregarDominio("src/dominios/dinheiro/dinheiro.ts");
const { sugerirComplementos } = carregarDominio("src/dominios/carrinho/sugerir-complementos.ts", {
  "@/dominios/dinheiro/dinheiro": dinheiro,
});
const cardapio = referencia.cardapio;
const produtos = cardapio.categorias.flatMap((categoria) => categoria.produtos);
const linha = (produto) => ({
  linha_id: `${produto.id}||`, produto_id: produto.id, quantidade: 1,
  adicionais_ids: [], observacao: "",
  exibicao: { nome: produto.nome, preco: produto.preco, adicionais: [] },
});
const resultado = cardapio.categorias.flatMap((categoria) => categoria.produtos.map((produto) => ({
  categoria: categoria.nome,
  produto: produto.nome,
  preco: produto.preco,
  sugestoes: sugerirComplementos(cardapio, [linha(produto)], "bh").map((item) => ({ nome: item.nome, preco: item.preco })),
})));

let paresVerificados = 0;
const falhasPares = [];
for (let primeiro = 0; primeiro < produtos.length; primeiro++) {
  for (let segundo = primeiro; segundo < produtos.length; segundo++) {
    const pedido = primeiro === segundo
      ? [{ ...linha(produtos[primeiro]), quantidade: 2 }]
      : [linha(produtos[primeiro]), linha(produtos[segundo])];
    const sugestoes = sugerirComplementos(cardapio, pedido, "bh");
    if (sugestoes.length !== 3 || new Set(sugestoes.map((item) => item.id)).size !== 3 ||
        sugestoes.some((item) => pedido.some((incluido) => incluido.produto_id === item.id))) {
      falhasPares.push([produtos[primeiro].nome, produtos[segundo].nome]);
    }
    paresVerificados++;
  }
}
const resumo = {
  unidade: "bh", produtos: resultado.length,
  produtosComTresSugestoes: resultado.filter((item) => item.sugestoes.length === 3).length,
  paresVerificados, falhasPares, sha256CatalogoOrigem: referencia.sha256,
  fonte: "Catálogo versionado; não representa consulta ao banco em execução.",
};
const destino = resolve(raiz, "docs/evidencias-sugestoes");
mkdirSync(destino, { recursive: true });
writeFileSync(resolve(destino, "cobertura-bh.json"), JSON.stringify({ resumo, produtos: resultado }, null, 2) + "\n");
const celula = (valor) => `"${String(valor).replaceAll('"', '""')}"`;
const linhas = [["categoria", "produto", "preco", "sugestao_1", "preco_1", "sugestao_2", "preco_2", "sugestao_3", "preco_3"],
  ...resultado.map((item) => [item.categoria, item.produto, item.preco, ...item.sugestoes.flatMap((sugestao) => [sugestao.nome, sugestao.preco])])];
writeFileSync(resolve(destino, "cobertura-bh.csv"), "\uFEFF" + linhas.map((campos) => campos.map(celula).join(";")).join("\n") + "\n");
const tabela = resultado.map((item) => `| ${item.categoria} | ${item.produto} | ${item.sugestoes.map((sugestao) => `${sugestao.nome} — R$ ${sugestao.preco.replace('.', ',')}`).join(" | ")} |`);
writeFileSync(resolve(destino, "cobertura-bh.md"), [
  "# Cobertura de recomendações — BH", "",
  `${resumo.produtosComTresSugestoes}/${resumo.produtos} produtos com três sugestões. ${paresVerificados} combinações de dois itens/duas unidades verificadas; ${falhasPares.length} falhas.`, "",
  "Valores do catálogo versionado. A matriz mostra cada produto sozinho; a oferta muda com quantidade, combos, adicionais e demais itens do pedido. A ativação da interface está restrita a BH.", "",
  "Gerado por `node scripts/auditar-sugestoes-bh.mjs`.", "",
  "| Categoria | Produto no carrinho | Sugestão 1 | Sugestão 2 | Sugestão 3 |",
  "|---|---|---|---|---|", ...tabela, "",
].join("\n"));
console.log(JSON.stringify(resumo, null, 2));
if (resumo.produtosComTresSugestoes !== resumo.produtos || falhasPares.length) process.exitCode = 1;
