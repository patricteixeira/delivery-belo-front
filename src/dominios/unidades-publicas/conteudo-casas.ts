/**
 * Apresentação editorial de cada casa.
 *
 * Endereço, expediente e a própria lista de unidades passaram a ser contrato do
 * backend. Só o texto de marca permanece aqui, porque está amarrado à direção visual
 * do site, que ainda não foi desenhada — congelar o formato dele agora seria apostar
 * num layout inexistente.
 */

export interface ApresentacaoCasa {
  slug: string;
  apresentacao: string;
}

export const APRESENTACOES: readonly ApresentacaoCasa[] = [
  {
    slug: "bh",
    apresentacao:
      "A casa de origem. Torra própria, balcão comprido e o brunch que virou hábito de bairro.",
  },
  {
    slug: "sp",
    apresentacao:
      "O mesmo café mineiro em São Paulo, com carta própria de drinks e um salão mais silencioso.",
  },
];

export function obterApresentacao(slug: string): string {
  return APRESENTACOES.find((casa) => casa.slug === slug)?.apresentacao ?? "";
}
