import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import {
  lerCardapioPublico,
  lerInformacoesUnidade,
  lerProdutoPublico,
} from "@/dominios/cardapio-publico/api-cardapio-publico";
import { servidor } from "@/testes/msw/servidor";

const ORIGEM = "http://127.0.0.1:8000";

describe("api pública do cardápio", () => {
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
