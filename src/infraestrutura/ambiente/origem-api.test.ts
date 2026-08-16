import { describe, expect, it } from "vitest";

import {
  obterOrigemApi,
  obterOrigemApiServidor,
} from "@/infraestrutura/ambiente/origem-api";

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

describe("origem da API para componentes de servidor", () => {
  it("prefere a origem dedicada ao servidor", () => {
    expect(
      obterOrigemApiServidor({
        ORIGEM_API_SERVIDOR: "http://django:8000",
        NEXT_PUBLIC_ORIGEM_API: "http://127.0.0.1:8000",
      }),
    ).toBe("http://django:8000");
  });

  it("recai sobre a origem pública quando a dedicada não existe", () => {
    expect(
      obterOrigemApiServidor({
        NEXT_PUBLIC_ORIGEM_API: "http://127.0.0.1:8000",
      }),
    ).toBe("http://127.0.0.1:8000");
  });

  it.each([
    ["com caminho", "http://django:8000/api"],
    ["com credencial embutida", "http://usuario:senha@django:8000"],
    ["com protocolo não HTTP", "ftp://django:8000"],
  ])("recusa uma origem dedicada %s", (_cenario, valor) => {
    expect(() => obterOrigemApiServidor({ ORIGEM_API_SERVIDOR: valor })).toThrow(
      "ORIGEM_API_SERVIDOR deve conter somente uma origem HTTP válida.",
    );
  });

  it("recusa ambiente sem nenhuma origem configurada", () => {
    expect(() => obterOrigemApiServidor({})).toThrow(
      "NEXT_PUBLIC_ORIGEM_API deve conter somente uma origem HTTP válida.",
    );
  });
});
