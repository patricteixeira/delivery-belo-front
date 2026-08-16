/**
 * Conteúdo editorial das casas.
 *
 * `Unidade` não possui endereço, horário nem telefone no backend, e não existe rota
 * que liste unidades. Enquanto for assim, esses dados são conteúdo de marca
 * versionado aqui. Tempos estimados e configuração de frete continuam vindo de
 * `/api/unidades/{slug}/informacoes/`, que é a fonte real.
 *
 * Endereço e horário aguardam confirmação da proprietária.
 */

export interface HorarioCasa {
  dias: string;
  faixa: string;
}

export interface Casa {
  slug: string;
  nome: string;
  cidade: string;
  bairro: string;
  endereco: string;
  horarios: HorarioCasa[];
  apresentacao: string;
}

export const CASAS: readonly Casa[] = [
  {
    slug: "bh",
    nome: "Belô Café Savassi",
    cidade: "Belo Horizonte",
    bairro: "Savassi",
    endereco: "Savassi, Belo Horizonte — Minas Gerais",
    horarios: [
      { dias: "Segunda a sexta", faixa: "7h às 20h" },
      { dias: "Sábado e domingo", faixa: "8h às 18h" },
    ],
    apresentacao:
      "A casa de origem. Torra própria, balcão comprido e o brunch que virou hábito de bairro.",
  },
  {
    slug: "sp",
    nome: "Belô Café Jardins",
    cidade: "São Paulo",
    bairro: "Jardins",
    endereco: "Jardins, São Paulo — São Paulo",
    horarios: [
      { dias: "Segunda a sexta", faixa: "7h às 20h" },
      { dias: "Sábado e domingo", faixa: "8h às 18h" },
    ],
    apresentacao:
      "O mesmo café mineiro em São Paulo, com carta própria de drinks e um salão mais silencioso.",
  },
];

export function obterCasa(slug: string): Casa | undefined {
  return CASAS.find((casa) => casa.slug === slug);
}

export function ehSlugDeCasa(slug: string): boolean {
  return CASAS.some((casa) => casa.slug === slug);
}
