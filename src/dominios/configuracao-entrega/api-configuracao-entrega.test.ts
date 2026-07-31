import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";

import { criarApiConfiguracaoEntrega } from "@/dominios/configuracao-entrega/api-configuracao-entrega";
import { criarClienteApi } from "@/infraestrutura/api/cliente-api";
import { servidor } from "@/testes/msw/servidor";

const origemApi = "https://api.belo.test";

describe("API administrativa de configuração de entrega", () => {
  it("consulta a configuração completa da unidade", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/configuracao-entrega/`,
        () =>
          HttpResponse.json({
            aceita_retirada: true,
            aceita_entrega: true,
            modo_frete: "por_faixa",
            valor_frete: "0.00",
            faixas_frete: [
              { ate_subtotal: "50.00", valor: "8.00" },
              { ate_subtotal: "100.00", valor: "4.00" },
            ],
            tempo_estimado_retirada_min: 20,
            tempo_estimado_entrega_min: 50,
          }),
      ),
    );
    const api = criarApiConfiguracaoEntrega(
      criarClienteApi({ origem: origemApi }),
    );

    await expect(api.consultar("bh")).resolves.toMatchObject({
      modo_frete: "por_faixa",
      faixas_frete: [
        { ate_subtotal: "50.00", valor: "8.00" },
        { ate_subtotal: "100.00", valor: "4.00" },
      ],
    });
  });

  it("altera somente os campos informados com o CSRF atual", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    servidor.use(
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/configuracao-entrega/`,
        async ({ request }) => {
          expect(request.headers.get("X-CSRFToken")).toBe("token-atual");
          expect(await request.json()).toEqual({
            modo_frete: "fixo",
            valor_frete: "9.50",
            faixas_frete: [],
          });
          return HttpResponse.json({
            aceita_retirada: true,
            aceita_entrega: true,
            modo_frete: "fixo",
            valor_frete: "9.50",
            faixas_frete: [],
            tempo_estimado_retirada_min: 20,
            tempo_estimado_entrega_min: 50,
          });
        },
      ),
    );
    const api = criarApiConfiguracaoEntrega(
      criarClienteApi({ origem: origemApi }),
    );

    await expect(
      api.alterar("bh", {
        modo_frete: "fixo",
        valor_frete: "9.50",
        faixas_frete: [],
      }),
    ).resolves.toMatchObject({ modo_frete: "fixo", valor_frete: "9.50" });
  });
});
