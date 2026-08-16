import { describe, expect, it } from "vitest";

import { deCentavos, formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";

describe("conversão de dinheiro", () => {
  it("converte string decimal em centavos", () => {
    expect(paraCentavos("8.50")).toBe(850);
    expect(paraCentavos("24.00")).toBe(2400);
    expect(paraCentavos("0.00")).toBe(0);
  });

  it("aceita valores sem casas decimais ou com uma casa", () => {
    expect(paraCentavos("8")).toBe(800);
    expect(paraCentavos("8.5")).toBe(850);
  });

  it("preserva a exatidão onde o ponto flutuante falha", () => {
    expect(0.1 + 0.2).not.toBe(0.3);

    const total = [paraCentavos("0.10"), paraCentavos("0.20")].reduce(
      (soma, parcela) => soma + parcela,
      0,
    );

    expect(total).toBe(30);
    expect(deCentavos(total)).toBe("0.30");
  });

  it("recusa valor não numérico", () => {
    expect(() => paraCentavos("oito reais")).toThrow();
    expect(() => paraCentavos("")).toThrow();
    expect(() => paraCentavos("8.505")).toThrow();
  });

  it("converte centavos de volta para string decimal de duas casas", () => {
    expect(deCentavos(850)).toBe("8.50");
    expect(deCentavos(5)).toBe("0.05");
    expect(deCentavos(0)).toBe("0.00");
  });

  it("formata centavos como moeda brasileira", () => {
    expect(formatarReais(850).replace(/ /g, " ")).toBe("R$ 8,50");
    expect(formatarReais(0).replace(/ /g, " ")).toBe("R$ 0,00");
    expect(formatarReais(123456).replace(/ /g, " ")).toBe("R$ 1.234,56");
  });
});
