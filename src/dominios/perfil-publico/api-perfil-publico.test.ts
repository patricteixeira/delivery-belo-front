import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import {
  alterarPerfilPublico,
  consultarPerfilPublico,
} from "@/dominios/perfil-publico/api-perfil-publico";
import { servidor } from "@/testes/msw/servidor";

const ORIGEM = "http://127.0.0.1:8000";
const CAMINHO = `${ORIGEM}/api/administracao/unidades/bh/perfil-publico/`;

const PERFIL = {
  endereco: {
    cep: "30140-071",
    logradouro: "Rua Antônio de Albuquerque",
    numero: "123",
    bairro: "Savassi",
    cidade: "Belo Horizonte",
    complemento: "",
  },
  horarios_funcionamento: [{ dia_semana: 0, abre: "08:00", fecha: "22:00" }],
};

describe("api do perfil público", () => {
  it("consulta o perfil da unidade", async () => {
    servidor.use(http.get(CAMINHO, () => HttpResponse.json(PERFIL)));

    await expect(consultarPerfilPublico("bh")).resolves.toEqual(PERFIL);
  });

  it("envia alterações parciais por PATCH", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    let corpoRecebido: unknown;
    servidor.use(
      http.patch(CAMINHO, async ({ request }) => {
        corpoRecebido = await request.json();
        return HttpResponse.json(PERFIL);
      }),
    );

    await alterarPerfilPublico("bh", {
      horarios_funcionamento: PERFIL.horarios_funcionamento,
    });

    expect(corpoRecebido).toEqual({
      horarios_funcionamento: PERFIL.horarios_funcionamento,
    });
  });

  it("escapa o slug no caminho", async () => {
    servidor.use(
      http.get(`${ORIGEM}/api/administracao/unidades/b%2Fh/perfil-publico/`, () =>
        HttpResponse.json(PERFIL),
      ),
    );

    await expect(consultarPerfilPublico("b/h")).resolves.toBeTruthy();
  });

  it("propaga erro de validação do backend", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    servidor.use(
      http.patch(CAMINHO, () =>
        HttpResponse.json(
          { erro: { codigo: "VALIDACAO", mensagem: "Expediente inválido." } },
          { status: 400 },
        ),
      ),
    );

    await expect(
      alterarPerfilPublico("bh", { horarios_funcionamento: [] }),
    ).rejects.toMatchObject({ status: 400, codigo: "VALIDACAO" });
  });
});
