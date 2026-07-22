import { describe, expect, it } from "vitest";

import { ErroApi } from "@/infraestrutura/api/cliente-api";
import {
  criarClienteConsultas,
  deveRepetirConsulta,
} from "@/infraestrutura/consultas/cliente-consultas";

describe("política de consultas", () => {
  it("repete uma única vez apenas falhas transitórias de leitura", () => {
    expect(deveRepetirConsulta(0, new TypeError("rede"))).toBe(true);
    expect(
      deveRepetirConsulta(
        0,
        new ErroApi({
          status: 503,
          codigo: "FALHA_INESPERADA",
          mensagem: "Indisponível.",
        }),
      ),
    ).toBe(true);
    expect(
      deveRepetirConsulta(
        0,
        new ErroApi({
          status: 401,
          codigo: "NAO_AUTENTICADO",
          mensagem: "Autenticação necessária.",
        }),
      ),
    ).toBe(false);
    expect(deveRepetirConsulta(1, new TypeError("rede"))).toBe(false);
  });

  it("desabilita repetição automática de mutações", () => {
    const cliente = criarClienteConsultas();

    expect(cliente.getDefaultOptions().mutations?.retry).toBe(false);
  });
});
