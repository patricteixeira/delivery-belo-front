import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";

import { criarApiCardapio } from "@/dominios/cardapio/api-cardapio";
import { criarClienteApi } from "@/infraestrutura/api/cliente-api";
import { servidor } from "@/testes/msw/servidor";

const origemApi = "https://api.belo.test";

describe("API administrativa do cardápio", () => {
  it("consulta a árvore integral da unidade, inclusive recursos inativos", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/cardapio/`,
        () =>
          HttpResponse.json({
            unidade: { id: 1, nome: "Belô Café BH", slug: "bh" },
            categorias: [
              {
                id: 1,
                nome: "Cafés",
                ordem: 1,
                ativo: false,
                produtos: [
                  {
                    id: 10,
                    categoria_id: 1,
                    nome: "Espresso",
                    descricao: "Café curto.",
                    preco: "8.50",
                    chave_foto: "",
                    ordem: 1,
                    ativo: true,
                    disponivel: false,
                    grupos_adicionais: [],
                  },
                ],
              },
            ],
          }),
      ),
    );
    const api = criarApiCardapio(criarClienteApi({ origem: origemApi }));

    await expect(api.consultar("bh")).resolves.toMatchObject({
      categorias: [
        {
          ativo: false,
          produtos: [{ nome: "Espresso", disponivel: false }],
        },
      ],
    });
  });

  it("cria cada recurso na coleção correta com CSRF", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    const requisicoes: { caminho: string; corpo: unknown }[] = [];
    servidor.use(
      http.post(`${origemApi}/api/administracao/unidades/bh/*`, async ({ request }) => {
        expect(request.headers.get("X-CSRFToken")).toBe("token-atual");
        requisicoes.push({
          caminho: new URL(request.url).pathname,
          corpo: await request.json(),
        });
        return HttpResponse.json({ id: requisicoes.length }, { status: 201 });
      }),
    );
    const api = criarApiCardapio(criarClienteApi({ origem: origemApi }));

    await api.criar("bh", "categoria", {
      nome: "Brunch",
      ordem: 2,
      ativo: true,
    });
    await api.criar("bh", "produto", {
      categoria_id: 1,
      nome: "Bowl",
      descricao: "Bowl montado.",
      preco: "24.00",
      ordem: 1,
      ativo: true,
      disponivel: true,
    });
    await api.criar("bh", "grupo", {
      produto_id: 2,
      nome: "Escolha uma proteína",
      minimo_selecoes: 1,
      maximo_selecoes: 1,
    });
    await api.criar("bh", "adicional", {
      grupo_id: 3,
      nome: "Frango",
      acrescimo_preco: "8.00",
      disponivel: true,
    });

    expect(requisicoes.map((item) => item.caminho)).toEqual([
      "/api/administracao/unidades/bh/categorias/",
      "/api/administracao/unidades/bh/produtos/",
      "/api/administracao/unidades/bh/grupos-adicionais/",
      "/api/administracao/unidades/bh/adicionais/",
    ]);
    expect(requisicoes[1]?.corpo).toMatchObject({ preco: "24.00" });
  });

  it("altera um único campo e remove no detalhe correto sem retry implícito", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    servidor.use(
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/produtos/10/`,
        async ({ request }) => {
          expect(await request.json()).toEqual({ disponivel: false });
          return HttpResponse.json({ id: 10, disponivel: false });
        },
      ),
      http.delete(
        `${origemApi}/api/administracao/unidades/bh/categorias/1/`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const api = criarApiCardapio(criarClienteApi({ origem: origemApi }));

    await expect(
      api.alterar("bh", { tipo: "produto", id: 10 }, { disponivel: false }),
    ).resolves.toMatchObject({ id: 10, disponivel: false });
    await expect(
      api.remover("bh", { tipo: "categoria", id: 1 }),
    ).resolves.toBeUndefined();
  });
});
