import type { ProdutoResumoPublico } from "@/dominios/cardapio-publico/tipos";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";

type ProdutoComPreco = Pick<ProdutoResumoPublico, "preco" | "preco_minimo" | "venda_avulsa" | "informacoes">;

export function descreverPrecoProduto(produto: ProdutoComPreco): string {
  if (produto.venda_avulsa === false || produto.preco_minimo === null) {
    return produto.informacoes?.observacao_venda || "Sem opção disponível";
  }
  const minimo = paraCentavos(produto.preco_minimo ?? produto.preco);
  if (minimo === 0) return "Escolha as opções";
  return `${minimo > paraCentavos(produto.preco) ? "A partir de " : ""}${formatarReais(minimo)}`;
}

export function PrecoProduto({ produto, classe }: { produto: ProdutoComPreco & { preco_regular?: string }; classe: string }) {
  return <p className={classe}>
    {produto.preco_regular ? <del className="publico-preco-regular">{formatarReais(paraCentavos(produto.preco_regular))}</del> : null}
    {descreverPrecoProduto(produto)}
  </p>;
}

export function SelosProduto({ selos }: { selos?: string[] }) {
  if (!selos?.length) return null;
  return <ul className="publico-selos" aria-label="Características do produto">
    {selos.map((selo) => <li key={selo}>{selo}</li>)}
  </ul>;
}

const ROTULOS: Record<string, string> = {
  volume: "Volume", pais: "País", regiao: "Região", produtor: "Produtor",
  tipo_vinho: "Tipo", safra: "Safra", uvas: "Uvas", teor_alcoolico: "Teor alcoólico",
  destaques: "Destaques do cardápio",
};

export function InformacoesProduto({ informacoes }: { informacoes?: Record<string, string> }) {
  const campos = Object.entries(informacoes ?? {}).filter(([campo, valor]) => ROTULOS[campo] && valor);
  if (!campos.length) return null;
  return <dl className="publico-ficha-produto">
    {campos.map(([campo, valor]) => <div key={campo}><dt>{ROTULOS[campo]}</dt><dd>{valor}</dd></div>)}
  </dl>;
}
