import type {
  CategoriaCardapio,
  DadosPorTipoCardapio,
  TipoRecursoCardapio,
} from "@/dominios/cardapio/tipos";

export type FiltroCardapio = "todos" | "ativos" | "indisponiveis";

export function filtrarCategoriasCardapio(
  categorias: CategoriaCardapio[],
  filtro: FiltroCardapio,
): CategoriaCardapio[] {
  if (filtro === "todos") {
    return categorias;
  }

  if (filtro === "ativos") {
    return categorias
      .filter((categoria) => categoria.ativo)
      .map((categoria) => ({
        ...categoria,
        produtos: categoria.produtos.filter((produto) => produto.ativo),
      }));
  }

  return categorias.flatMap((categoria) => {
    const produtos = categoria.produtos.flatMap((produto) => {
      if (!produto.disponivel) {
        return [produto];
      }

      const gruposAdicionais = produto.grupos_adicionais.flatMap((grupo) => {
        const adicionais = grupo.adicionais.filter(
          (adicional) => !adicional.disponivel,
        );
        return adicionais.length ? [{ ...grupo, adicionais }] : [];
      });

      return gruposAdicionais.length
        ? [{ ...produto, grupos_adicionais: gruposAdicionais }]
        : [];
    });

    return produtos.length ? [{ ...categoria, produtos }] : [];
  });
}

export function normalizarValorMonetario(valor: string): string | null {
  const partes = valor.trim().replace(",", ".").match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!partes) {
    return null;
  }

  const reais = partes[1]!.replace(/^0+(?=\d)/, "");
  const centavos = (partes[2] ?? "").padEnd(2, "0");
  return `${reais}.${centavos}`;
}

export type ErrosRecursoCardapio = Record<string, string>;

function validarNomeOrdem(
  dados: { nome: string; ordem?: number },
  erros: ErrosRecursoCardapio,
) {
  if (!dados.nome.trim()) {
    erros.nome = "Informe um nome.";
  }
  if (
    dados.ordem !== undefined &&
    (!Number.isInteger(dados.ordem) || dados.ordem < 0)
  ) {
    erros.ordem = "Use uma ordem inteira igual ou maior que zero.";
  }
}

export function validarDadosRecursoCardapio<Tipo extends TipoRecursoCardapio>(
  tipo: Tipo,
  dados: DadosPorTipoCardapio[Tipo],
): ErrosRecursoCardapio {
  const erros: ErrosRecursoCardapio = {};

  if (tipo === "categoria") {
    validarNomeOrdem(dados as DadosPorTipoCardapio["categoria"], erros);
  }

  if (tipo === "produto") {
    const produto = dados as DadosPorTipoCardapio["produto"];
    validarNomeOrdem(produto, erros);
    if (!normalizarValorMonetario(produto.preco)) {
      erros.preco = "Informe um preço válido, com no máximo duas casas decimais.";
    }
    if (produto.preco_promocional && (!normalizarValorMonetario(produto.preco_promocional) || Number(produto.preco_promocional) >= Number(produto.preco))) {
      erros.preco_promocional = "Informe um preço promocional menor que o regular.";
    }
    if (!produto.preco_promocional && produto.horarios_promocao?.length) {
      erros.horarios_promocao = "Informe o preço promocional antes de definir seus horários.";
    }
  }

  if (tipo === "grupo") {
    const grupo = dados as DadosPorTipoCardapio["grupo"];
    validarNomeOrdem(grupo, erros);
    if (!Number.isInteger(grupo.minimo_selecoes) || grupo.minimo_selecoes < 0) {
      erros.minimo_selecoes = "O mínimo deve ser um número inteiro não negativo.";
    }
    if (!Number.isInteger(grupo.maximo_selecoes) || grupo.maximo_selecoes < 1) {
      erros.maximo_selecoes = "O máximo deve ser um número inteiro a partir de um.";
    } else if (grupo.minimo_selecoes > grupo.maximo_selecoes) {
      erros.maximo_selecoes = "O máximo não pode ser menor que o mínimo.";
    }
  }

  if (tipo === "adicional") {
    const adicional = dados as DadosPorTipoCardapio["adicional"];
    if (!adicional.produto_componente_id) {
      validarNomeOrdem({ nome: adicional.nome ?? "" }, erros);
    }
    if (!normalizarValorMonetario(adicional.acrescimo_preco)) {
      erros.acrescimo_preco =
        "Informe um acréscimo válido, com no máximo duas casas decimais.";
    }
  }

  return erros;
}
