import type { CardapioPublico, ProdutoResumoPublico } from "@/dominios/cardapio-publico/tipos";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";
import { paraCentavos } from "@/dominios/dinheiro/dinheiro";

type Familia =
  | "refeicao" | "petisco" | "lanche" | "doce" | "cafe" | "cha"
  | "refrigerante" | "suco" | "agua" | "alcool"
  | "emporio_cafe" | "emporio_utensilio" | "complemento" | "outro";
type Complemento = Exclude<Familia, "refeicao" | "alcool" | "complemento" | "outro">;

const PREFERIDOS: Record<Complemento, string[]> = {
  refrigerante: ["coca cola", "coca cola zero", "guarana"],
  suco: ["suco de laranja", "suco laranja", "suco verde"],
  doce: ["brigadeiros da casa", "brigadeiro", "brigadeiro belga", "bolo da ju", "brownie"],
  cafe: ["espresso", "cappuccino cremoso", "coadinho especial belo"],
  cha: ["cha matte da serra", "cha casa de vo", "cha azedim"],
  lanche: ["pao de queijo", "croissant tradicional", "pao na chapa"],
  petisco: ["burrata da casa", "dadinho de tapioca", "croqueta de fraldinha com queijo"],
  agua: ["agua sem gas", "agua s gas", "agua com gas"],
  emporio_cafe: ["cafe belo grao 250 grs", "cafe belo moido 250 grs"],
  emporio_utensilio: ["xicara de ceramica artesanal 110 ml", "xicara de ceramica artesanal 200 ml"],
};

const COMBINACOES: Record<Familia, Complemento[]> = {
  refeicao: ["refrigerante", "suco", "doce", "agua", "cafe", "cha"],
  petisco: ["refrigerante", "suco", "agua", "doce", "cafe"],
  lanche: ["cafe", "suco", "doce", "agua", "refrigerante", "cha"],
  doce: ["cafe", "agua", "lanche", "cha", "suco"],
  cafe: ["lanche", "doce", "agua", "cha", "suco"],
  cha: ["lanche", "doce", "agua", "suco", "cafe"],
  refrigerante: ["lanche", "doce", "cafe", "petisco", "cha"],
  suco: ["lanche", "doce", "cafe", "petisco", "cha"],
  agua: ["lanche", "doce", "cafe", "petisco", "cha"],
  alcool: ["petisco", "agua", "doce", "lanche"],
  emporio_cafe: ["emporio_utensilio", "doce", "lanche", "cafe", "agua"],
  emporio_utensilio: ["emporio_cafe", "doce", "lanche", "cafe", "agua"],
  complemento: ["lanche", "doce", "agua", "cafe", "suco"],
  outro: ["suco", "doce", "cafe", "agua", "lanche", "cha"],
};

const PRIORIDADE_CONTEXTO: Familia[] = [
  "refeicao", "petisco", "lanche", "cafe", "cha", "doce", "alcool",
  "emporio_cafe", "emporio_utensilio", "refrigerante", "suco", "agua", "complemento", "outro",
];
const BEBIDAS_FRIAS: Familia[] = ["refrigerante", "suco", "agua"];

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function classificar(nomeOriginal: string, categoria: string): Familia {
  const nome = normalizar(nomeOriginal);
  const grupo = normalizar(categoria);
  if (grupo === "emporio") return /xicara|caneca|utensilio/.test(nome) ? "emporio_utensilio" : "emporio_cafe";
  if (/^(opcao|adicional|acrescimo)\b/.test(nome)) return "complemento";
  if (/^(coca cola|guarana|refrigerante|tonica)\b/.test(nome)) return "refrigerante";
  if (/^agua\b/.test(nome)) return "agua";
  if (/^cha\b/.test(nome) || /^chas\b/.test(grupo)) return "cha";
  if (/^suco\b|^limonada\b|^lemonades?\b|^soda italiana\b/.test(nome)) return "suco";
  if (/mocktails?|moktails?|sucos|lemonades/.test(grupo)) return "suco";
  if (/\b(vinhos?|espumantes|drinks)\b/.test(grupo) || grupo === "cervejas" || /^long neck\b/.test(nome)) return "alcool";
  if (["cafes", "cafes gelados", "gelados", "cafes e cha gelado"].includes(grupo)) return "cafe";
  // Um croissant doce continua sendo sobremesa mesmo publicado em Sanduíches.
  if (/^sobremesas?\b|^doces$|^tortas e doces$|^acai$/.test(grupo) ||
      /^(bolo|brigadeiro|brownie|acai)\b|\b(nutella|nuttela|rabanada|pao de queijo doce|pao de queijo docim)\b/.test(nome) ||
      (/^croissant\b/.test(nome) && /doce de leite|goiabada/.test(nome))) return "doce";
  if (/^(entradinhas|petiscos)$/.test(grupo)) return "petisco";
  if (/^(principais|pratos?|entrada|entrada executivo|sugestao do chefe)$/.test(grupo) ||
      /bowls|bolws|saladas/.test(grupo) || grupo === "prato executivo") return "refeicao";
  if (["lanches", "lanches rapido", "sanduiches", "toast", "toasts", "brunch", "entradinhas do brunch", "combinado nao sai caro", "box"].includes(grupo)) return "lanche";
  return "outro";
}

interface ProdutoClassificado {
  produto: ProdutoResumoPublico;
  familia: Familia;
  categoria: string;
  ordemCategoria: number;
}

function contextoDoPedido(produtos: ProdutoClassificado[], linhas: LinhaCarrinho[]) {
  const quantidades = new Map<Familia, number>();
  const principais = new Set<Familia>();
  const somar = (familia: Familia, quantidade: number) => {
    quantidades.set(familia, (quantidades.get(familia) ?? 0) + quantidade);
  };
  for (const linha of linhas) {
    const encontrado = produtos.find(({ produto }) => produto.id === linha.produto_id);
    if (!encontrado) continue;
    principais.add(encontrado.familia);
    somar(encontrado.familia, linha.quantidade);
    for (const adicional of linha.exibicao.adicionais) {
      const familia = classificar(adicional.nome, "");
      if (familia !== "outro") somar(familia, linha.quantidade);
    }
    // Somente combos: café usado como ingrediente de um prato não conta como bebida.
    if (/brunch|combinado|box/.test(normalizar(encontrado.categoria)) ||
        /^combo\b/.test(normalizar(encontrado.produto.nome))) {
      const descricao = normalizar(encontrado.produto.descricao);
      if (/\b(cafe|coado|espresso|capuccino|cappuccino|latte|bebidas quentes)\b/.test(descricao)) somar("cafe", linha.quantidade);
      if (/\b(suco|lemonade|limonada|bebidas geladas)\b/.test(descricao)) somar("suco", linha.quantidade);
      if (/\b(bolo|brigadeiro|brownie|torta)\b/.test(descricao)) somar("doce", linha.quantidade);
    }
  }
  const familiaPrincipal = PRIORIDADE_CONTEXTO.find((familia) => principais.has(familia));
  const familiasDeRefeicao: Familia[] = ["refeicao", "lanche", "petisco"];
  const refeicoes = familiasDeRefeicao.reduce((soma, familia) => soma + (quantidades.get(familia) ?? 0), 0);
  const bebidasFrias = BEBIDAS_FRIAS.reduce((soma, familia) => soma + (quantidades.get(familia) ?? 0), 0);
  return { familiaPrincipal, quantidades, bebidaFriaAtendida: bebidasFrias >= Math.max(1, refeicoes) };
}

/** Até três complementos do catálogo da unidade, considerando toda a montagem. */
export function sugerirComplementos(
  cardapio: CardapioPublico,
  linhas: LinhaCarrinho[],
  slugUnidade: string,
): ProdutoResumoPublico[] {
  if (cardapio.unidade.slug !== slugUnidade || linhas.length === 0) return [];
  const produtos: ProdutoClassificado[] = cardapio.categorias.flatMap((categoria) =>
    categoria.produtos.map((produto) => ({
      produto, categoria: categoria.nome, familia: classificar(produto.nome, categoria.nome),
      ordemCategoria: categoria.ordem,
    })),
  );
  const contexto = contextoDoPedido(produtos, linhas);
  // Um produto removido do catálogo não fornece contexto a partir do snapshot antigo.
  if (!contexto.familiaPrincipal) return [];
  const preferencias = COMBINACOES[contexto.familiaPrincipal];
  const escolhidos = new Set(linhas.map((linha) => linha.produto_id));
  const resultado: ProdutoResumoPublico[] = [];

  function atendida(familia: Complemento) {
    if (BEBIDAS_FRIAS.includes(familia)) return contexto.bebidaFriaAtendida;
    return (contexto.quantidades.get(familia) ?? 0) > 0;
  }

  function candidatos(familia: Complemento) {
    const prioridade = (nome: string) => {
      const indice = PREFERIDOS[familia].indexOf(normalizar(nome));
      return indice < 0 ? PREFERIDOS[familia].length : indice;
    };
    return produtos.filter((item) => item.familia === familia &&
      item.produto.venda_avulsa !== false &&
      !escolhidos.has(item.produto.id) && paraCentavos(item.produto.preco) > 0)
      .sort((primeiro, segundo) =>
        prioridade(primeiro.produto.nome) - prioridade(segundo.produto.nome) ||
        primeiro.ordemCategoria - segundo.ordemCategoria ||
        primeiro.produto.ordem - segundo.produto.ordem || primeiro.produto.id - segundo.produto.id)
      .map(({ produto }) => produto);
  }

  function acrescentar(familias: Complemento[]) {
    const alternativas = familias.map(candidatos);
    while (resultado.length < 3) {
      let acrescentou = false;
      for (const opcoes of alternativas) {
        const produto = opcoes.find((opcao) => !escolhidos.has(opcao.id));
        if (!produto) continue;
        resultado.push(produto);
        escolhidos.add(produto.id);
        acrescentou = true;
        if (resultado.length === 3) break;
      }
      if (!acrescentou) break;
    }
  }

  acrescentar(preferencias.filter((familia) => !atendida(familia)));
  // Um pedido completo continua recebendo alternativas; presença reduz prioridade,
  // não elimina definitivamente a família. O mesmo produto nunca é repetido.
  acrescentar(preferencias.filter(atendida));
  return resultado;
}
