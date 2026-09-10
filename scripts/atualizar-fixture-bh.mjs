import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arquivo = resolve(process.argv[2] ?? resolve(raiz, "../belocafe-backend/cardapio/dados/cardapio_belo_cafe.json"));
const conteudo = readFileSync(arquivo);
const bh = JSON.parse(conteudo).unidades.find((unidade) => unidade.slug === "bh");
if (!bh) throw new Error("A fonte não contém BH.");
const centavos = (valor) => Math.round(Number(valor) * 100);
let identificador = 0;
const categorias = bh.categorias.map((categoria, indice) => ({
  id: indice + 1, nome: categoria.nome, ordem: categoria.ordem,
  produtos: categoria.produtos.map((produto) => {
    const minimo = centavos(produto.preco) + produto.grupos_adicionais.reduce((total, grupo) =>
      total + grupo.adicionais.filter((adicional) => adicional.disponivel !== false)
        .map((adicional) => centavos(adicional.acrescimo_preco)).sort((a, b) => a - b)
        .slice(0, grupo.minimo_selecoes).reduce((soma, preco) => soma + preco, 0), 0);
    return {
      id: ++identificador, nome: produto.nome, descricao: produto.descricao,
      preco: produto.preco, chave_foto: produto.chave_foto, ordem: produto.ordem,
      preco_minimo: produto.venda_avulsa === false ? null : (minimo / 100).toFixed(2),
      venda_avulsa: produto.venda_avulsa !== false, informacoes: produto.informacoes ?? {},
    };
  }),
}));
const referencia = {
  origem: "cardapio/dados/cardapio_belo_cafe.json",
  sha256: createHash("sha256").update(conteudo).digest("hex"),
  cardapio: { unidade: { slug: "bh", nome: "Belô Café BH" }, categorias },
};
writeFileSync(resolve(raiz, "src/testes/fixtures/catalogo-bh-publicado.json"), JSON.stringify(referencia, null, 2) + "\n");
console.log(JSON.stringify({ produtos: identificador, sha256: referencia.sha256 }));
