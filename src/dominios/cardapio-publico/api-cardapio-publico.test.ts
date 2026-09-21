import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import {
  lerCardapioPublico,
  lerCardapioParaCarrinho,
  lerInformacoesUnidade,
  lerProdutoPublico,
  listarUnidadesPublicas,
} from "@/dominios/cardapio-publico/api-cardapio-publico";
import { servidor } from "@/testes/msw/servidor";

const ORIGEM = "http://127.0.0.1:8000";

describe("api pública do cardápio", () => {
  it.each(["bh", "sp"])("solicita opções para conferir apenas o carrinho de BH (%s)", async (slug) => {
    let opcoes: string | null = null;
    servidor.use(http.get(`${ORIGEM}/api/unidades/${slug}/cardapio/`, ({ request }) => {
      opcoes = new URL(request.url).searchParams.get("incluir_opcoes");
      return HttpResponse.json({ unidade: { nome: slug, slug }, categorias: [] });
    }));
    await lerCardapioParaCarrinho(slug);
    expect(opcoes).toBe(slug === "bh" ? "1" : null);
  });
  it("lê o catálogo do carrinho sem cache para conferir os valores atuais", async () => {
    let cache: RequestCache | undefined;
    servidor.use(http.get(`${ORIGEM}/api/unidades/bh/cardapio/`, ({ request }) => {
      cache = request.cache;
      return HttpResponse.json({ unidade: { nome: "Belô Café BH", slug: "bh" }, categorias: [] });
    }));
    await lerCardapioParaCarrinho("bh");
    expect(cache).toBe("no-store");
  });
  it("consulta o cardápio da unidade preservando a ordem editorial", async () => {
    servidor.use(
      http.get(`${ORIGEM}/api/unidades/bh/cardapio/`, () =>
        HttpResponse.json({
          unidade: { nome: "Belô Café BH", slug: "bh" },
          categorias: [
            {
              id: 1,
              nome: "Cafés",
              ordem: 1,
              produtos: [
                {
                  id: 10,
                  nome: "Espresso",
                  descricao: "Café espresso.",
                  preco: "8.50",
                  chave_foto: "cardapio/espresso.webp",
                  ordem: 1,
                },
              ],
            },
          ],
        }),
      ),
    );

    const cardapio = await lerCardapioPublico("bh");

    expect(cardapio.unidade.slug).toBe("bh");
    expect(cardapio.categorias[0]?.produtos[0]?.nome).toBe("Espresso");
  });

  it("escapa o slug ao montar o caminho", async () => {
    servidor.use(
      http.get(`${ORIGEM}/api/unidades/b%2Fh/cardapio/`, () =>
        HttpResponse.json({ unidade: { nome: "x", slug: "b/h" }, categorias: [] }),
      ),
    );

    await expect(lerCardapioPublico("b/h")).resolves.toBeTruthy();
  });

  it("detalha um produto com grupos de adicionais", async () => {
    servidor.use(
      http.get(`${ORIGEM}/api/unidades/bh/produtos/20/`, () =>
        HttpResponse.json({
          id: 20,
          nome: "Bowl",
          descricao: "Bowl montado pelo cliente.",
          preco: "24.00",
          chave_foto: "",
          categoria: { id: 2, nome: "Brunch" },
          grupos_adicionais: [
            {
              id: 5,
              nome: "Escolha uma proteína",
              minimo_selecoes: 1,
              maximo_selecoes: 1,
              adicionais: [{ id: 31, nome: "Frango", acrescimo_preco: "8.00" }],
            },
          ],
        }),
      ),
    );

    const produto = await lerProdutoPublico("bh", 20);

    expect(produto.grupos_adicionais[0]?.minimo_selecoes).toBe(1);
  });

  it("propaga 404 do backend como ErroApi", async () => {
    servidor.use(
      http.get(`${ORIGEM}/api/unidades/xx/cardapio/`, () =>
        HttpResponse.json(
          { erro: { codigo: "NAO_ENCONTRADO", mensagem: "Recurso não encontrado." } },
          { status: 404 },
        ),
      ),
    );

    await expect(lerCardapioPublico("xx")).rejects.toMatchObject({
      status: 404,
      codigo: "NAO_ENCONTRADO",
    });
  });

  it("consulta as informações de atendimento da unidade", async () => {
    servidor.use(
      http.get(`${ORIGEM}/api/unidades/bh/informacoes/`, () =>
        HttpResponse.json({
          nome: "Belô Café BH",
          slug: "bh",
          atendimento: {
            aceita_retirada: true,
            aceita_entrega: true,
            tempo_estimado_retirada_min: 15,
            tempo_estimado_entrega_min: 45,
          },
          frete: { modo: "gratis", valor: "0.00", faixas: [] },
        }),
      ),
    );

    const informacoes = await lerInformacoesUnidade("bh");

    expect(informacoes.atendimento.tempo_estimado_entrega_min).toBe(45);
  });
});

describe("listagem pública de unidades", () => {
  it("devolve as unidades ativas com o estado operacional", async () => {
    servidor.use(
      http.get(`${ORIGEM}/api/unidades/`, () =>
        HttpResponse.json({
          unidades: [
            {
              nome: "Belô Café Savassi",
              slug: "bh",
              endereco: {
                cep: "30140-071",
                logradouro: "Rua Antônio de Albuquerque",
                numero: "123",
                bairro: "Savassi",
                cidade: "Belo Horizonte",
                complemento: "",
              },
              horarios_funcionamento: [
                { dia_semana: 0, abre: "08:00", fecha: "22:00" },
              ],
              aberto_agora: true,
            },
          ],
        }),
      ),
    );

    const unidades = await listarUnidadesPublicas();

    expect(unidades).toHaveLength(1);
    expect(unidades[0]?.slug).toBe("bh");
    expect(unidades[0]?.aberto_agora).toBe(true);
  });

  it("devolve lista vazia quando não há unidade ativa", async () => {
    servidor.use(
      http.get(`${ORIGEM}/api/unidades/`, () => HttpResponse.json({ unidades: [] })),
    );

    await expect(listarUnidadesPublicas()).resolves.toEqual([]);
  });
});
