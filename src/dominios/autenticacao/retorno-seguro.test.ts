import { describe, expect, it } from "vitest";

import { obterRetornoSeguro } from "@/dominios/autenticacao/retorno-seguro";

describe("retorno após autenticação", () => {
  it("preserva somente uma rota interna da administração", () => {
    expect(obterRetornoSeguro("/administracao/bh/pedidos")).toBe(
      "/administracao/bh/pedidos",
    );
    expect(obterRetornoSeguro("https://site-malicioso.test")).toBe(
      "/administracao",
    );
    expect(obterRetornoSeguro("//site-malicioso.test")).toBe("/administracao");
    expect(obterRetornoSeguro(null)).toBe("/administracao");
  });
});
