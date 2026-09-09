import { describe, expect, it } from "vitest";
import { sugerirComplementos } from "@/dominios/carrinho/sugerir-complementos";
import { CARDAPIO_SUGESTOES, linhaDoProduto } from "@/testes/fixtures/sugestoes";

function sugeridos(ids: number[], cardapio = CARDAPIO_SUGESTOES, slug = "bh") {
  return sugerirComplementos(cardapio, ids.map(linhaDoProduto), slug).map((p) => p.nome);
}

describe("complementos coerentes com o pedido", () => {
  it("sugere refrigerante, suco e doce para uma refeição", () => {
    expect(sugeridos([1])).toEqual(["Coca Cola", "Suco de laranja", "Brigadeiros da Casa"]);
  });
  it("combina um lanche com café, suco e doce", () => {
    expect(sugeridos([12])).toEqual(["Espresso", "Suco de laranja", "Brigadeiros da Casa"]);
  });
  it("combina café com lanche, doce e água", () => {
    expect(sugeridos([9])).toEqual(["Pão de Queijo", "Brigadeiros da Casa", "Água sem gás"]);
  });
  it("oferece café e acompanhamento quando há apenas doce", () => {
    expect(sugeridos([7])).toEqual(["Espresso", "Água sem gás", "Pão de Queijo"]);
  });
  it("prioriza doce e café quando a refeição já tem bebida", () => {
    expect(sugeridos([1, 2])).toEqual(["Brigadeiros da Casa", "Espresso", "Bolo da Ju"]);
  });
  it("não oferece mais doces se o pedido já tem sobremesa", () => {
    expect(sugeridos([1, 7])).toEqual(["Coca Cola", "Suco de laranja", "Água sem gás"]);
  });
  it("não repete produtos, nem suas variações de linha", () => {
    const linhas = [linhaDoProduto(1), linhaDoProduto(2), { ...linhaDoProduto(2), observacao: "gelada", linha_id: "2||gelada" }];
    const resposta = sugerirComplementos(CARDAPIO_SUGESTOES, linhas, "bh");
    expect(resposta.every((p) => ![1, 2].includes(p.id))).toBe(true);
    expect(new Set(resposta.map((p) => p.id)).size).toBe(resposta.length);
  });
  it("usa o catálogo disponível, com os preços atuais e sem preencher com álcool ou complementos avulsos", () => {
    const cardapio = structuredClone(CARDAPIO_SUGESTOES);
    cardapio.categorias.forEach((c) => { c.produtos = c.produtos.filter((p) => [1, 5, 6, 11, 14, 15].includes(p.id)); });
    cardapio.categorias[2]!.produtos[0]!.preco = "18.00";
    expect(sugerirComplementos(cardapio, [linhaDoProduto(1)], "bh")).toEqual([expect.objectContaining({ id: 6, preco: "18.00" })]);
  });
  it("não mistura unidades, nem sugere para carrinho vazio ou só de empório", () => {
    expect(sugeridos([], CARDAPIO_SUGESTOES)).toEqual([]);
    expect(sugeridos([1], CARDAPIO_SUGESTOES, "sp")).toEqual([]);
    expect(sugeridos([15])).toEqual([]);
  });
  it("reconhece categorias em maiúsculas usadas em SP e mantém os produtos dessa unidade", () => {
    const cardapio = structuredClone(CARDAPIO_SUGESTOES);
    cardapio.unidade.slug = "sp";
    cardapio.categorias[0]!.nome = "PRATOS";
    cardapio.categorias.forEach((c) => { c.nome = c.nome.toUpperCase(); });
    expect(sugeridos([1], cardapio, "sp")).toEqual(["Coca Cola", "Suco de laranja", "Brigadeiros da Casa"]);
  });
  it("não usa o nome guardado de um produto que saiu do catálogo para definir contexto", () => {
    expect(sugerirComplementos(CARDAPIO_SUGESTOES, [{ ...linhaDoProduto(1), produto_id: 999 }], "bh")).toEqual([]);
  });
});
