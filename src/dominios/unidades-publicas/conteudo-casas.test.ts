import { describe, expect, it } from "vitest";

import {
  CASAS,
  ehSlugDeCasa,
  obterCasa,
} from "@/dominios/unidades-publicas/conteudo-casas";

describe("conteúdo das casas", () => {
  it("apresenta exatamente as duas casas do Belô Café", () => {
    expect(CASAS.map((casa) => casa.slug)).toEqual(["bh", "sp"]);
  });

  it("descreve cada casa com endereço, horários e apresentação", () => {
    for (const casa of CASAS) {
      expect(casa.nome.length).toBeGreaterThan(0);
      expect(casa.cidade.length).toBeGreaterThan(0);
      expect(casa.bairro.length).toBeGreaterThan(0);
      expect(casa.endereco.length).toBeGreaterThan(0);
      expect(casa.horarios.length).toBeGreaterThan(0);
      expect(casa.apresentacao.length).toBeGreaterThan(0);
    }
  });

  it("encontra uma casa pelo slug", () => {
    expect(obterCasa("bh")?.cidade).toBe("Belo Horizonte");
    expect(obterCasa("sp")?.cidade).toBe("São Paulo");
    expect(obterCasa("desconhecida")).toBeUndefined();
  });

  it("reconhece slugs válidos e recusa nomes de rota reservados", () => {
    expect(ehSlugDeCasa("sp")).toBe(true);
    expect(ehSlugDeCasa("administracao")).toBe(false);
  });
});
