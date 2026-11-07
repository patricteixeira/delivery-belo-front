import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ler = (arquivo) => JSON.parse(readFileSync(resolve(raiz, arquivo), "utf8"));
const referencia = ler("src/testes/fixtures/catalogo-bh-publicado.json");
const atualizacao = ler("docs/evidencias-livemenu/atualizacao-20261106.json");
if (referencia.sha256 !== atualizacao.sha256_catalogo) throw new Error("Catálogos de evidência divergentes.");
const produtos = referencia.cardapio.categorias.flatMap((categoria) => categoria.produtos);
const comFoto = produtos.filter((produto) => produto.chave_foto);
for (const produto of comFoto) {
  const conteudo = readFileSync(resolve(raiz, "public/cardapio", produto.chave_foto));
  const metadados = await sharp(conteudo).metadata();
  if (!metadados.width || !metadados.height) throw new Error(`Foto sem dimensão: ${produto.nome}`);
  await sharp(conteudo).raw().toBuffer();
  const alterada = atualizacao.fotos.find((foto) => foto.id_livemenu === produto.informacoes?.id_livemenu);
  if (!alterada || alterada.chave_foto !== produto.chave_foto ||
      alterada.sha256 !== createHash("sha256").update(conteudo).digest("hex") ||
      alterada.dimensoes[0] !== metadados.width || alterada.dimensoes[1] !== metadados.height) {
    throw new Error(`Foto difere do download conferido: ${produto.nome}`);
  }
}
if (produtos.length !== atualizacao.total_produtos || comFoto.length !== atualizacao.total_fotos ||
    atualizacao.fotos.length !== comFoto.length) {
  throw new Error("Contagem difere da fonte BH de 06/11/2026 com as exclusões preservadas.");
}
console.log(JSON.stringify({ produtos: produtos.length, fotos_decodificadas: comFoto.length,
  downloads_com_hash_conferido: atualizacao.fotos.length, sem_foto_na_origem: produtos.length - comFoto.length }));
