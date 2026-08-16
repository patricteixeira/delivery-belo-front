import { describe, expect, it } from "vitest";

import { resolverUrlFoto } from "@/dominios/cardapio-publico/resolver-foto";

describe("resolução da foto do produto", () => {
  it("devolve vazio quando a chave está ausente", () => {
    expect(resolverUrlFoto("", "https://midia.exemplo")).toBe("");
    expect(resolverUrlFoto("   ", "https://midia.exemplo")).toBe("");
  });

  it("devolve vazio enquanto não existe base configurada", () => {
    expect(resolverUrlFoto("cardapio/espresso.webp", "")).toBe("");
    expect(resolverUrlFoto("cardapio/espresso.webp", undefined)).toBe("");
  });

  it("monta a URL a partir da base e da chave", () => {
    expect(resolverUrlFoto("cardapio/espresso.webp", "https://midia.exemplo")).toBe(
      "https://midia.exemplo/cardapio/espresso.webp",
    );
  });

  it("não duplica barras entre base e chave", () => {
    expect(resolverUrlFoto("/cardapio/espresso.webp", "https://midia.exemplo/")).toBe(
      "https://midia.exemplo/cardapio/espresso.webp",
    );
  });
});
