import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";

import { criarApiAutenticacao } from "@/dominios/autenticacao/api-autenticacao";
import { criarClienteApi } from "@/infraestrutura/api/cliente-api";
import { servidor } from "@/testes/msw/servidor";

const origemApi = "https://api.belo.test";
const contextoSessao = {
  usuario: {
    id: 7,
    nome_usuario: "maria",
    nome_completo: "Maria Silva",
    email: "maria@exemplo.com.br",
  },
  unidades: [
    {
      id: 1,
      nome: "Belô Café BH",
      slug: "bh",
      papel: "gerente_unidade" as const,
    },
  ],
};

describe("API de autenticação", () => {
  it("prepara CSRF, entra, consulta a sessão e sai pelas rotas publicadas", async () => {
    const chamadas: string[] = [];
    servidor.use(
      http.get(`${origemApi}/api/autenticacao/csrf/`, () => {
        chamadas.push("preparar");
        return HttpResponse.json({ estado: "csrf_configurado" });
      }),
      http.post(
        `${origemApi}/api/autenticacao/entrar/`,
        async ({ request }) => {
          chamadas.push("entrar");
          expect(await request.json()).toEqual({
            identificador: "maria",
            senha: "segredo",
          });
          return HttpResponse.json(contextoSessao);
        },
      ),
      http.get(`${origemApi}/api/autenticacao/sessao/`, () => {
        chamadas.push("sessao");
        return HttpResponse.json(contextoSessao);
      }),
      http.post(`${origemApi}/api/autenticacao/sair/`, () => {
        chamadas.push("sair");
        return new HttpResponse(null, { status: 204 });
      }),
    );
    document.cookie = "csrftoken=token-atual; path=/";
    const api = criarApiAutenticacao(
      criarClienteApi({ origem: origemApi }),
    );

    await expect(api.prepararCsrf()).resolves.toBeUndefined();
    await expect(
      api.entrar({ identificador: "maria", senha: "segredo" }),
    ).resolves.toEqual(contextoSessao);
    await expect(api.consultarSessao()).resolves.toEqual(contextoSessao);
    await expect(api.sair()).resolves.toBeUndefined();
    expect(chamadas).toEqual(["preparar", "entrar", "sessao", "sair"]);
  });
});
