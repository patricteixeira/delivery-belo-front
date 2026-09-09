import type {
  CardapioPublico,
  ProdutoResumoPublico,
} from "@/dominios/cardapio-publico/tipos";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";
import { paraCentavos } from "@/dominios/dinheiro/dinheiro";

type Familia =
  | "refeicao"
  | "lanche"
  | "cafe"
  | "refrigerante"
  | "suco"
  | "agua"
  | "doce"
  | "outro";
type Complemento = Exclude<Familia, "refeicao" | "outro">;

const PREFERIDOS: Record<Complemento, string[]> = {
  refrigerante: ["coca cola", "coca cola zero"],
  suco: ["suco de laranja", "suco laranja", "suco verde"],
  doce: ["brigadeiros da casa", "brigadeiro belga", "bolo da ju", "brownie"],
  cafe: ["espresso", "cappuccino cremoso", "coadinho especial belo"],
  lanche: ["pao de queijo", "croissant tradicional", "pao na chapa"],
  agua: ["agua sem gas", "agua s gas", "agua com gas"],
};

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function classificar(produto: ProdutoResumoPublico, categoria: string): Familia {
  const nome = normalizar(produto.nome);
  const grupo = normalizar(categoria);
  // Classificação editorial conservadora. Categoria desconhecida não vira bebida
  // ou comida por aproximação; o catálogo continua sendo a fonte dos produtos.
  if (grupo === "emporio" || /\b(vinhos?|espumantes|drinks)\b/.test(grupo)) {
    return "outro";
  }
  if (/^(opcao|adicional|acrescimo)\b/.test(nome)) return "outro";
  if (/^(coca cola|guarana|refrigerante)\b/.test(nome)) return "refrigerante";
  if (/^suco\b|^limonada\b/.test(nome)) return "suco";
  if (/^agua\b/.test(nome)) return "agua";
  if (["cafes", "cafes gelados", "gelados"].includes(grupo)) return "cafe";
  if (["sobremesas", "doces", "tortas e doces"].includes(grupo)) return "doce";
  if (
    /^(principais|pratos?|bowls|bolws|entradinhas)$/.test(grupo) ||
    grupo.includes("saladas") || grupo === "prato executivo"
  ) {
    return "refeicao";
  }
  if ([
    "lanches", "sanduiches", "toast", "toasts", "brunch", "entradinhas do brunch", "petiscos",
  ].includes(grupo)) {
    return "lanche";
  }
  return "outro";
}

function preferenciasDoPedido(familias: Set<Familia>): Complemento[] {
  if (familias.has("refeicao")) return ["refrigerante", "suco", "doce", "agua", "cafe"];
  if (familias.has("lanche")) return ["cafe", "suco", "doce", "agua", "refrigerante"];
  if (familias.has("cafe")) return ["lanche", "doce", "agua"];
  if (familias.has("doce")) return ["cafe", "agua", "lanche"];
  if (familias.has("refrigerante") || familias.has("suco") || familias.has("agua")) {
    return ["lanche", "doce", "cafe"];
  }
  return [];
}

/** Até três complementos por curadoria, sem alegar frequência de compra. */
export function sugerirComplementos(
  cardapio: CardapioPublico,
  linhas: LinhaCarrinho[],
  slugUnidade: string,
): ProdutoResumoPublico[] {
  if (cardapio.unidade.slug !== slugUnidade || linhas.length === 0) return [];
  const produtos = cardapio.categorias.flatMap((categoria) =>
    categoria.produtos.map((produto) => ({
      produto,
      familia: classificar(produto, categoria.nome),
      ordemCategoria: categoria.ordem,
    })),
  );
  const noPedido = new Set(linhas.map((linha) => linha.produto_id));
  const familias = new Set(
    produtos.filter(({ produto }) => noPedido.has(produto.id)).map(({ familia }) => familia),
  );
  const temBebida = familias.has("refrigerante") || familias.has("suco") || familias.has("agua");
  const preferencias = preferenciasDoPedido(familias).filter((familia) =>
    !familias.has(familia) && !(temBebida && ["refrigerante", "suco", "agua"].includes(familia)),
  );
  const resultado: ProdutoResumoPublico[] = [];
  const escolhidos = new Set(noPedido);
  const porFamilia = preferencias.map((familia) => {
    const prioridade = (nome: string) => {
      const indice = PREFERIDOS[familia].indexOf(normalizar(nome));
      return indice < 0 ? PREFERIDOS[familia].length : indice;
    };
    return produtos
      .filter((item) =>
        item.familia === familia && !noPedido.has(item.produto.id) &&
        paraCentavos(item.produto.preco) > 0,
      )
      .sort((primeiro, segundo) =>
        prioridade(primeiro.produto.nome) - prioridade(segundo.produto.nome) ||
        primeiro.ordemCategoria - segundo.ordemCategoria ||
        primeiro.produto.ordem - segundo.produto.ordem ||
        primeiro.produto.id - segundo.produto.id,
      )
      .map(({ produto }) => produto);
  });
  // Primeiro diversifica os acompanhamentos; só depois oferece outra alternativa
  // da mesma família, quando as demais já estão no pedido ou não estão disponíveis.
  while (resultado.length < 3) {
    let acrescentou = false;
    for (const candidatos of porFamilia) {
      const produto = candidatos.find((candidato) => !escolhidos.has(candidato.id));
      if (!produto) continue;
      resultado.push(produto);
      escolhidos.add(produto.id);
      acrescentou = true;
      if (resultado.length === 3) break;
    }
    if (!acrescentou) break;
  }
  return resultado;
}
