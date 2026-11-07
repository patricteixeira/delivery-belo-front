import { describe, expect, it } from "vitest";
import { catalogoBH as catalogo } from "@/testes/fixtures/catalogo-bh";
import type { CardapioPublico, ProdutoResumoPublico } from "@/dominios/cardapio-publico/tipos";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";
import { sugerirComplementos } from "@/dominios/carrinho/sugerir-complementos";

function linha(produto: ProdutoResumoPublico, quantidade = 1): LinhaCarrinho {
  return {
    linha_id: `${produto.id}||`, produto_id: produto.id, quantidade,
    adicionais_ids: [], observacao: "",
    exibicao: { nome: produto.nome, preco: produto.preco, adicionais: [] },
  };
}

function produtos(cardapio: CardapioPublico) {
  return cardapio.categorias.flatMap((categoria) => categoria.produtos);
}

function buscar(cardapio: CardapioPublico, nome: string) {
  return produtos(cardapio).find((produto) => produto.nome === nome)!;
}

function nomes(cardapio: CardapioPublico, pedido: LinhaCarrinho[]) {
  return sugerirComplementos(cardapio, pedido, cardapio.unidade.slug).map((produto) => produto.nome);
}

for (const cardapio of [catalogo.cardapio]) {
  describe(`todos os produtos publicados de ${cardapio.unidade.slug}`, () => {
    for (const produto of produtos(cardapio)) {
      it(`${produto.nome} recebe três complementos disponíveis da própria unidade`, () => {
        const resposta = sugerirComplementos(cardapio, [linha(produto)], cardapio.unidade.slug);
        expect(resposta).toHaveLength(3);
        expect(new Set(resposta.map((item) => item.id)).size).toBe(3);
        expect(resposta.every((item) => item.id !== produto.id && Number(item.preco) > 0)).toBe(true);
        expect(resposta.every((item) => produtos(cardapio).includes(item))).toBe(true);
      });
    }
  });
}

const bh = catalogo.cardapio;

describe("contexto comercial do pedido inteiro", () => {
  it("oferece petisco e água para vinho, sem deixar bebidas alcoólicas sem contexto", () => {
    expect(nomes(bh, [linha(buscar(bh, "Aresti Sauvignon Blanc"))])).toEqual([
      "Burrata da Casa", "Água S/ Gás", "Brigadeiros da casa",
    ]);
  });

  it("combina chá com lanche, doce e água", () => {
    expect(nomes(bh, [linha(buscar(bh, "Chá Matte da Serra"))])).toEqual([
      "Pão de Queijo", "Brigadeiros da casa", "Água S/ Gás",
    ]);
  });

  it("reconhece doces colocados na categoria de sanduíches", () => {
    const cardapio = structuredClone(bh);
    const doce = buscar(cardapio, "Croissant de Morango com Nutella");
    cardapio.categorias.forEach((categoria) => {
      categoria.produtos = categoria.produtos.filter((produto) => produto.id !== doce.id);
      if (categoria.nome === "Sanduiches") categoria.produtos.push(doce);
    });
    expect(nomes(cardapio, [linha(doce)])[0]).toBe("Cappuccino Cremoso");
  });

  it("considera as bebidas incluídas em um combo", () => {
    const resposta = nomes(bh, [linha(buscar(bh, "Hora do Café"))]);
    expect(resposta[0]).toBe("Brigadeiros da casa");
    expect(resposta).not.toContain("Suco de laranja");
    expect(resposta).not.toContain("Espresso");
  });

  it("considera bebidas escolhidas como adicionais do prato", () => {
    const pedido = linha(buscar(bh, "Filé Belô"));
    pedido.exibicao.adicionais = [{ id: 700, nome: "Coca Cola", acrescimo_preco: "10.00" }];
    pedido.adicionais_ids = [700];
    const resposta = nomes(bh, [pedido]);
    expect(resposta[0]).toBe("Brigadeiros da casa");
    expect(resposta).not.toContain("Suco de laranja");
  });

  it("ainda oferece bebida quando três refeições têm só uma bebida", () => {
    const resposta = nomes(bh, [linha(buscar(bh, "Filé Belô"), 3), linha(buscar(bh, "Coca Cola"))]);
    expect(resposta).toContain("Suco de laranja");
  });

  it("mantém três alternativas quando o pedido já tem refeição, bebida, doce, café e água", () => {
    const pedido = ["Filé Belô", "Coca Cola", "Brigadeiros da casa", "Cappuccino Cremoso", "Água S/ Gás"]
      .map((nome) => linha(buscar(bh, nome)));
    const resposta = sugerirComplementos(bh, pedido, "bh");
    expect(resposta).toHaveLength(3);
    expect(resposta.every((produto) => !pedido.some((item) => item.produto_id === produto.id))).toBe(true);
  });

  it("oferece itens de preparo e acompanhamento a quem compra café para levar", () => {
    const resposta = nomes(bh, [linha(buscar(bh, "Café Belô grão 250 grs"))]);
    expect(resposta[0]).toBe("Xicara de cerâmica artesanal 110 ml");
    expect(resposta).toContain("Brigadeiros da casa");
  });

  it("oferece café para levar a quem compra uma xícara", () => {
    expect(nomes(bh, [linha(buscar(bh, "Xicara de cerâmica artesanal 110 ml"))])[0])
      .toBe("Café Belô grão 250 grs");
  });

  it("novas categorias recebem uma combinação geral sem exigir cadastro manual", () => {
    const cardapio = structuredClone(bh);
    const novidade = { ...buscar(bh, "Filé Belô"), id: 999, nome: "Novidade da casa" };
    cardapio.categorias.push({ id: 99, ordem: 99, nome: "Especiais da temporada", produtos: [novidade] });
    expect(sugerirComplementos(cardapio, [linha(novidade)], "bh")).toHaveLength(3);
  });

  it("não sugere produtos repetidos quando todos os candidatos já foram incluídos", () => {
    expect(sugerirComplementos(bh, produtos(bh).map((produto) => linha(produto)), "bh")).toEqual([]);
  });

  it("mantém a oferta para cada produto mesmo em um pedido com todas as famílias principais", () => {
    const base = ["Filé Belô", "Coca Cola", "Brigadeiros da casa", "Cappuccino Cremoso", "Água S/ Gás"];
    for (const produto of produtos(bh)) {
      const itens = [produto, ...base.map((nome) => buscar(bh, nome))];
      const unicos = [...new Map(itens.map((item) => [item.id, item])).values()];
      const resposta = sugerirComplementos(bh, unicos.map((item) => linha(item)), "bh");
      expect(resposta, produto.nome).toHaveLength(3);
      expect(resposta.every((item) => !unicos.some((incluido) => incluido.id === item.id))).toBe(true);
    }
  });
});
