import { beforeEach, describe, expect, it } from "vitest";

import {
  chaveArmazenamentoCarrinho,
  gravarCarrinhoArmazenado,
  lerCarrinhoArmazenado,
} from "@/dominios/carrinho/armazenamento-carrinho";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";

const LINHA: LinhaCarrinho = {
  linha_id: "10||",
  produto_id: 10,
  quantidade: 2,
  adicionais_ids: [],
  observacao: "",
  exibicao: { nome: "Espresso", preco: "8.50", adicionais: [] },
};

describe("persistência do carrinho", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("usa uma chave por unidade", () => {
    expect(chaveArmazenamentoCarrinho("bh")).toBe("belocafe.carrinho.bh");
    expect(chaveArmazenamentoCarrinho("sp")).toBe("belocafe.carrinho.sp");
  });

  it("grava e recupera as linhas da unidade", () => {
    gravarCarrinhoArmazenado("bh", [LINHA]);

    expect(lerCarrinhoArmazenado("bh")).toEqual([LINHA]);
  });

  it("não mistura carrinhos de unidades diferentes", () => {
    gravarCarrinhoArmazenado("bh", [LINHA]);

    expect(lerCarrinhoArmazenado("sp")).toEqual([]);
  });

  it("descarta conteúdo corrompido sem lançar", () => {
    localStorage.setItem(chaveArmazenamentoCarrinho("bh"), "{não é json");

    expect(lerCarrinhoArmazenado("bh")).toEqual([]);
  });

  it("descarta versão desconhecida", () => {
    localStorage.setItem(
      chaveArmazenamentoCarrinho("bh"),
      JSON.stringify({ versao: 99, linhas: [LINHA] }),
    );

    expect(lerCarrinhoArmazenado("bh")).toEqual([]);
  });

  it("descarta linhas com formato inválido", () => {
    localStorage.setItem(
      chaveArmazenamentoCarrinho("bh"),
      JSON.stringify({ versao: 1, linhas: [{ produto_id: "dez" }] }),
    );

    expect(lerCarrinhoArmazenado("bh")).toEqual([]);
  });

  it("descarta linha com quantidade não positiva", () => {
    localStorage.setItem(
      chaveArmazenamentoCarrinho("bh"),
      JSON.stringify({ versao: 1, linhas: [{ ...LINHA, quantidade: 0 }] }),
    );

    expect(lerCarrinhoArmazenado("bh")).toEqual([]);
  });

  it("não guarda nenhum campo de dado pessoal", () => {
    gravarCarrinhoArmazenado("bh", [LINHA]);
    const bruto = localStorage.getItem(chaveArmazenamentoCarrinho("bh")) ?? "";

    for (const proibido of ["telefone", "endereco", "cliente_nome", "cep"]) {
      expect(bruto).not.toContain(proibido);
    }
  });
});
