import { describe, expect, it } from "vitest";

import {
  grupoAtingiuMaximo,
  pendenciasDaSelecao,
} from "@/dominios/cardapio-publico/regras-selecao";
import type { GrupoAdicionalPublico } from "@/dominios/cardapio-publico/tipos";

const PROTEINA: GrupoAdicionalPublico = {
  id: 5,
  nome: "Escolha uma proteína",
  minimo_selecoes: 1,
  maximo_selecoes: 1,
  adicionais: [
    { id: 31, nome: "Frango", acrescimo_preco: "8.00" },
    { id: 32, nome: "Tofu", acrescimo_preco: "7.00" },
  ],
};

const EXTRAS: GrupoAdicionalPublico = {
  id: 6,
  nome: "Extras",
  minimo_selecoes: 0,
  maximo_selecoes: 2,
  adicionais: [
    { id: 41, nome: "Ovo", acrescimo_preco: "3.00" },
    { id: 42, nome: "Abacate", acrescimo_preco: "5.00" },
    { id: 43, nome: "Queijo", acrescimo_preco: "4.00" },
  ],
};

describe("regras de seleção de adicionais", () => {
  it("exige corrigir seleções antigas acima do máximo atual", () => {
    expect(pendenciasDaSelecao([PROTEINA], [31, 32])).toEqual([
      "Escolha uma proteína: selecione no máximo 1 opção.",
    ]);
  });
  it("aponta o grupo obrigatório ainda não satisfeito", () => {
    expect(pendenciasDaSelecao([PROTEINA], [])).toEqual([
      "Escolha uma proteína: selecione 1 opção.",
    ]);
  });

  it("não aponta pendência quando o mínimo foi atingido", () => {
    expect(pendenciasDaSelecao([PROTEINA], [31])).toEqual([]);
  });

  it("usa plural quando o mínimo é maior que um", () => {
    const grupo = { ...EXTRAS, minimo_selecoes: 2 };

    expect(pendenciasDaSelecao([grupo], [41])).toEqual(["Extras: selecione 2 opções."]);
  });

  it("ignora grupos opcionais", () => {
    expect(pendenciasDaSelecao([EXTRAS], [])).toEqual([]);
  });

  it("acumula pendências de vários grupos", () => {
    expect(
      pendenciasDaSelecao([PROTEINA, { ...EXTRAS, minimo_selecoes: 1 }], []),
    ).toHaveLength(2);
  });

  it("reconhece quando o grupo atingiu o máximo", () => {
    expect(grupoAtingiuMaximo(PROTEINA, [31])).toBe(true);
    expect(grupoAtingiuMaximo(EXTRAS, [41])).toBe(false);
    expect(grupoAtingiuMaximo(EXTRAS, [41, 42])).toBe(true);
  });

  it("conta apenas adicionais do próprio grupo", () => {
    expect(grupoAtingiuMaximo(PROTEINA, [41, 42])).toBe(false);
  });
});
