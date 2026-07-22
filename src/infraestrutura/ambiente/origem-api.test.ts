import { describe, expect, it } from "vitest";

import { obterOrigemApi } from "@/infraestrutura/ambiente/origem-api";

describe("origem da API", () => {
  it("normaliza uma origem HTTP configurada por ambiente", () => {
    expect(
      obterOrigemApi({ NEXT_PUBLIC_ORIGEM_API: "http://localhost:8000/" }),
    ).toBe("http://localhost:8000");
  });

  it.each([
    ["ausente", undefined],
    ["malformada", "belo-cafe"],
    ["com protocolo não HTTP", "file:///segredo"],
    ["com credencial embutida", "https://usuario:senha@api.exemplo.com"],
    ["com caminho", "https://api.exemplo.com/v1"],
  ])("recusa uma configuração %s", (_cenario, valor) => {
    expect(() =>
      obterOrigemApi({ NEXT_PUBLIC_ORIGEM_API: valor }),
    ).toThrow("NEXT_PUBLIC_ORIGEM_API deve conter somente uma origem HTTP válida.");
  });
});
