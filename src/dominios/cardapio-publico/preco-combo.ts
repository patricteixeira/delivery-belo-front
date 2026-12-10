import { paraCentavos } from "@/dominios/dinheiro/dinheiro";
import type { AdicionalPublico } from "./tipos";

export function precoDosItensAvulsos(opcoes: AdicionalPublico[]) {
  return opcoes.reduce((soma, opcao) => soma + paraCentavos(opcao.preco_avulso ?? "0.00"), 0);
}

export function precoComDescontoPercentual(precoEmCentavos: number, percentual: number) {
  return Math.floor((precoEmCentavos * (100 - percentual) + 50) / 100);
}
