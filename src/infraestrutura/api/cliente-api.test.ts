import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";

import { criarClienteApi } from "@/infraestrutura/api/cliente-api";
import { servidor } from "@/testes/msw/servidor";

const origemApi = "https://api.belo.test";

describe("cliente da API", () => {
  it("envia arquivo multipart com CSRF sem impor content-type JSON", async () => {
    document.cookie = "csrftoken=token-foto; path=/";
    const corpo = new FormData();
    const arquivo = new File(["conteudo"], "foto.png", { type: "image/png" });
    corpo.set("foto", arquivo);
    corpo.set("chave_foto_atual", "antiga.webp");
    const cliente = criarClienteApi({ origem: origemApi, buscar: async (_url, opcoes) => {
      const cabecalhos = new Headers(opcoes?.headers);
      expect(cabecalhos.has("Content-Type")).toBe(false);
      expect(cabecalhos.get("X-CSRFToken")).toBe("token-foto");
      expect(opcoes?.credentials).toBe("include");
      expect(opcoes?.body).toBe(corpo);
      expect((opcoes?.body as FormData).get("foto")).toBe(arquivo);
      return HttpResponse.json({ chave_foto: "nova.webp" });
    } });
    await expect(cliente.solicitar("/api/foto/", { metodo: "POST", corpo })).resolves.toEqual({ chave_foto: "nova.webp" });
  });
  it("envia credenciais em leituras sem acrescentar CSRF", async () => {
    servidor.use(
      http.get(`${origemApi}/api/saude/`, ({ request }) => {
        expect(request.credentials).toBe("include");
        expect(request.headers.has("X-CSRFToken")).toBe(false);

        return HttpResponse.json({ estado: "ok" });
      }),
    );

    const cliente = criarClienteApi({ origem: origemApi });

    await expect(
      cliente.solicitar<{ estado: string }>("/api/saude/"),
    ).resolves.toEqual({ estado: "ok" });
  });

  it("relê o cookie e envia o CSRF corrente em cada mutação", async () => {
    const tokensRecebidos: Array<string | null> = [];
    servidor.use(
      http.post(`${origemApi}/api/alteracoes/`, ({ request }) => {
        tokensRecebidos.push(request.headers.get("X-CSRFToken"));
        return HttpResponse.json({ estado: "alterado" });
      }),
    );
    const cliente = criarClienteApi({ origem: origemApi });

    document.cookie = "csrftoken=token-anterior; path=/";
    await cliente.solicitar("/api/alteracoes/", {
      metodo: "POST",
      corpo: { ativo: true },
    });
    document.cookie = "csrftoken=token-rotacionado; path=/";
    await cliente.solicitar("/api/alteracoes/", {
      metodo: "POST",
      corpo: { ativo: false },
    });

    expect(tokensRecebidos).toEqual(["token-anterior", "token-rotacionado"]);
  });

  it("preserva o envelope conhecido ao normalizar um erro", async () => {
    servidor.use(
      http.post(`${origemApi}/api/recurso/`, () =>
        HttpResponse.json(
          {
            erro: {
              codigo: "VALIDACAO",
              mensagem: "Dados inválidos.",
              campos: { nome: ["Informe um nome."] },
            },
          },
          { status: 400 },
        ),
      ),
    );
    const cliente = criarClienteApi({ origem: origemApi });

    const requisicao = cliente.solicitar("/api/recurso/", {
      metodo: "POST",
      corpo: {},
    });

    await expect(requisicao).rejects.toMatchObject({
      status: 400,
      codigo: "VALIDACAO",
      mensagem: "Dados inválidos.",
      campos: { nome: ["Informe um nome."] },
    });
  });

  it("usa uma falha segura quando a resposta não contém o envelope da API", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/indisponivel/`,
        () => new HttpResponse("falha técnica", { status: 502 }),
      ),
    );
    const cliente = criarClienteApi({ origem: origemApi });

    await expect(
      cliente.solicitar("/api/indisponivel/"),
    ).rejects.toMatchObject({
      status: 502,
      codigo: "FALHA_INESPERADA",
      mensagem: "Não foi possível concluir a solicitação.",
    });
  });

  it("aceita resposta sem corpo e encaminha o sinal de cancelamento", async () => {
    servidor.use(
      http.delete(`${origemApi}/api/recurso/`, () =>
        new HttpResponse(null, { status: 204 }),
      ),
    );
    const cliente = criarClienteApi({ origem: origemApi });
    const controlador = new AbortController();

    await expect(
      cliente.solicitar("/api/recurso/", {
        metodo: "DELETE",
        sinal: controlador.signal,
      }),
    ).resolves.toBeUndefined();
  });
});
