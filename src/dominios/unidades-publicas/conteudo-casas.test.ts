import { describe, expect, it } from "vitest";

import {
  APRESENTACOES,
  obterApresentacao,
} from "@/dominios/unidades-publicas/conteudo-casas";

describe("apresentação editorial das casas", () => {
  it("descreve as duas casas do Belô Café", () => {
    expect(APRESENTACOES.map((casa) => casa.slug)).toEqual(["bh", "sp"]);
  });

  it("não deixa nenhuma casa sem texto", () => {
    for (const casa of APRESENTACOES) {
      expect(casa.apresentacao.length).toBeGreaterThan(0);
    }
  });

  it("encontra a apresentação pelo slug", () => {
    expect(obterApresentacao("bh")).toContain("casa de origem");
  });

  it("devolve texto vazio para slug desconhecido, sem quebrar a tela", () => {
    expect(obterApresentacao("desconhecida")).toBe("");
  });
});
