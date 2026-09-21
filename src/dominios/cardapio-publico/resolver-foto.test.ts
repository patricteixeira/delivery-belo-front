import { afterEach, describe, expect, it, vi } from "vitest";

import { resolverUrlFoto } from "@/dominios/cardapio-publico/resolver-foto";

describe("resolução da foto do produto", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("serve foto enviada pela API e mantém a base do acervo original", () => {
    vi.stubEnv("NEXT_PUBLIC_ORIGEM_API", "https://api.belo.test");
    expect(resolverUrlFoto(`envios/bh/${"a".repeat(32)}.webp`, "/cardapio")).toBe(`https://api.belo.test/api/unidades/bh/fotos/${"a".repeat(32)}.webp`);
    expect(resolverUrlFoto("bh/cafe.webp", "/cardapio")).toBe("/cardapio/bh/cafe.webp");
  });
  it("não resolve caminhos de upload fora do formato permitido", () => {
    expect(resolverUrlFoto("envios/bh/../../segredo", "/cardapio")).toBe("");
  });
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
