import { describe, expect, it } from "vitest";

import {
  filtrarCategoriasCardapio,
  normalizarValorMonetario,
  validarDadosRecursoCardapio,
} from "@/dominios/cardapio/regras-cardapio";
import type { CategoriaCardapio } from "@/dominios/cardapio/tipos";

const categorias: CategoriaCardapio[] = [
  {
    id: 1,
    nome: "Cafés",
    ordem: 1,
    ativo: true,
    produtos: [
      {
        id: 10,
        categoria_id: 1,
        nome: "Espresso",
        descricao: "Curto.",
        preco: "8.50",
        chave_foto: "",
        ordem: 1,
        ativo: true,
        disponivel: true,
        grupos_adicionais: [
          {
            id: 20,
            produto_id: 10,
            nome: "Complementos",
            minimo_selecoes: 0,
            maximo_selecoes: 2,
            adicionais: [
              {
                id: 30,
                grupo_id: 20,
                nome: "Canela",
                acrescimo_preco: "1.00",
                disponivel: false,
              },
            ],
          },
        ],
      },
      {
        id: 11,
        categoria_id: 1,
        nome: "Coado",
        descricao: "No filtro.",
        preco: "10.00",
        chave_foto: "",
        ordem: 2,
        ativo: false,
        disponivel: false,
        grupos_adicionais: [],
      },
    ],
  },
  {
    id: 2,
    nome: "Arquivo",
    ordem: 2,
    ativo: false,
    produtos: [],
  },
];

describe("regras do editor de cardápio", () => {
  it("preserva a árvore integral no filtro todos", () => {
    expect(filtrarCategoriasCardapio(categorias, "todos")).toEqual(categorias);
  });

  it("mantém somente categorias e produtos ativos no filtro em operação", () => {
    expect(filtrarCategoriasCardapio(categorias, "ativos")).toEqual([
      expect.objectContaining({
        id: 1,
        produtos: [expect.objectContaining({ id: 10 })],
      }),
    ]);
  });

  it("preserva ancestrais para localizar produtos ou adicionais indisponíveis", () => {
    const resultado = filtrarCategoriasCardapio(categorias, "indisponiveis");

    expect(resultado).toHaveLength(1);
    expect(resultado[0]?.produtos.map((produto) => produto.id)).toEqual([10, 11]);
    expect(
      resultado[0]?.produtos[0]?.grupos_adicionais[0]?.adicionais,
    ).toEqual([expect.objectContaining({ id: 30, disponivel: false })]);
  });

  it("normaliza vírgula monetária sem converter por ponto flutuante", () => {
    expect(normalizarValorMonetario(" 24,5 ")).toBe("24.50");
    expect(normalizarValorMonetario("8")).toBe("8.00");
    expect(normalizarValorMonetario("1.234")).toBeNull();
  });

  it("valida nome, ordem, preço e limites conforme o tipo do recurso", () => {
    expect(
      validarDadosRecursoCardapio("produto", {
        categoria_id: 1,
        nome: " ",
        descricao: "",
        preco: "12,345",
        ordem: -1,
        ativo: true,
        disponivel: true,
      }),
    ).toMatchObject({
      nome: expect.any(String),
      preco: expect.any(String),
      ordem: expect.any(String),
    });

    expect(
      validarDadosRecursoCardapio("grupo", {
        produto_id: 10,
        nome: "Escolhas",
        minimo_selecoes: 2,
        maximo_selecoes: 1,
      }),
    ).toMatchObject({ maximo_selecoes: expect.any(String) });

    expect(
      validarDadosRecursoCardapio("adicional", {
        grupo_id: 20,
        nome: "Leite vegetal",
        acrescimo_preco: "3,50",
        disponivel: true,
      }),
    ).toEqual({});
  });
});
