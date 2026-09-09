import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import {
  consultarHistorico,
  consultarPedidoHistorico,
  validarFiltrosHistorico,
} from "@/dominios/pedidos/api-historico";
import { historicoBh, pedidoHistorico } from "@/testes/historico";
import { servidor } from "@/testes/msw/servidor";

const url =
  "http://127.0.0.1:8000/api/administracao/unidades/bh/pedidos/historico/";
const filtros = {
  inicio: "2026-09-01",
  fim: "2026-09-06",
  numero: "BH-042",
  estado: "cancelado" as const,
  pagina: 2,
};

describe("contrato do histórico", () => {
  it("envia unidade, filtros, página e sessão e mantém dinheiro textual", async () => {
    servidor.use(
      http.get(url, ({ request }) => {
        const consulta = new URL(request.url).searchParams;
        expect(Object.fromEntries(consulta)).toEqual({
          ...filtros,
          pagina: "2",
        });
        expect(request.credentials).toBe("include");
        return HttpResponse.json(historicoBh);
      }),
    );
    expect(
      (await consultarHistorico("bh", filtros, new AbortController().signal))
        .pedidos[0]?.total,
    ).toBe("33.00");
  });

  it("lê os snapshots do detalhe sem enviar mutação", async () => {
    servidor.use(
      http.get(`${url}42/`, () => HttpResponse.json(pedidoHistorico)),
    );
    const resultado = await consultarPedidoHistorico(
      "bh",
      42,
      new AbortController().signal,
    );
    expect(resultado.eventos[0]?.motivo).toBe("Cliente desistiu");
    expect(resultado.itens[0]?.nome).toBe("Café original");
  });

  it("recusa dados incompletos e resposta de outra unidade", async () => {
    servidor.use(
      http.get(url, () =>
        HttpResponse.json({
          ...historicoBh,
          unidade: { id: 2, slug: "sp", nome: "SP" },
        }),
      ),
    );
    await expect(
      consultarHistorico("bh", filtros, new AbortController().signal),
    ).rejects.toThrow();
    servidor.use(http.get(`${url}42/`, () => HttpResponse.json({ id: 42 })));
    await expect(
      consultarPedidoHistorico("bh", 42, new AbortController().signal),
    ).rejects.toThrow();
    servidor.use(
      http.get(`${url}42/`, () =>
        HttpResponse.json({ ...pedidoHistorico, id: 99 }),
      ),
    );
    await expect(
      consultarPedidoHistorico("bh", 42, new AbortController().signal),
    ).rejects.toThrow();
  });

  it("valida datas, página, estado e limite da busca", () => {
    expect(validarFiltrosHistorico(filtros)).toBe(true);
    for (const alteracao of [
      { inicio: "2026-09-30" },
      { fim: "2027-09-30" },
      { inicio: "2026-02-30" },
      { pagina: 0 },
      { pagina: NaN },
      { estado: "inventado" },
      { numero: "x".repeat(33) },
    ]) {
      expect(validarFiltrosHistorico({ ...filtros, ...alteracao })).toBe(false);
    }
    expect(
      validarFiltrosHistorico({
        ...filtros,
        inicio: "2024-01-01",
        fim: "2024-12-31",
      }),
    ).toBe(true);
  });
});
