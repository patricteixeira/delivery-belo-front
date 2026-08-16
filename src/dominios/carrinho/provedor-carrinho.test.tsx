import { render, screen } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { gravarCarrinhoArmazenado } from "@/dominios/carrinho/armazenamento-carrinho";
import { ProvedorCarrinho, useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";

const ESPRESSO: LinhaCarrinho = {
  linha_id: "10||",
  produto_id: 10,
  quantidade: 2,
  adicionais_ids: [],
  observacao: "",
  exibicao: { nome: "Espresso", preco: "8.50", adicionais: [] },
};

function Sonda() {
  const { linhas, quantidadeTotal, subtotalEmCentavos, adicionar, remover } =
    useCarrinho();

  return (
    <div>
      <p>total: {quantidadeTotal}</p>
      <p>subtotal: {subtotalEmCentavos}</p>
      <button
        type="button"
        onClick={() =>
          adicionar({
            produto_id: 10,
            quantidade: 1,
            adicionais_ids: [],
            observacao: "",
            exibicao: { nome: "Espresso", preco: "8.50", adicionais: [] },
          })
        }
      >
        Adicionar espresso
      </button>
      {linhas.map((linha) => (
        <button
          key={linha.linha_id}
          type="button"
          onClick={() => remover(linha.linha_id)}
        >
          Remover {linha.exibicao.nome}
        </button>
      ))}
    </div>
  );
}

describe("provedor do carrinho", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("começa vazio e acumula ao adicionar", async () => {
    render(
      <ProvedorCarrinho slugUnidade="bh">
        <Sonda />
      </ProvedorCarrinho>,
    );

    expect(screen.getByText("total: 0")).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Adicionar espresso" }));

    expect(screen.getByText("total: 1")).toBeInTheDocument();
    expect(screen.getByText("subtotal: 850")).toBeInTheDocument();
  });

  it("restaura o carrinho persistido da unidade", () => {
    gravarCarrinhoArmazenado("bh", [ESPRESSO]);

    render(
      <ProvedorCarrinho slugUnidade="bh">
        <Sonda />
      </ProvedorCarrinho>,
    );

    expect(screen.getByText("total: 2")).toBeInTheDocument();
  });

  it("não enxerga o carrinho de outra unidade", () => {
    gravarCarrinhoArmazenado("bh", [ESPRESSO]);

    render(
      <ProvedorCarrinho slugUnidade="sp">
        <Sonda />
      </ProvedorCarrinho>,
    );

    expect(screen.getByText("total: 0")).toBeInTheDocument();
  });

  it("persiste o que foi adicionado", async () => {
    render(
      <ProvedorCarrinho slugUnidade="bh">
        <Sonda />
      </ProvedorCarrinho>,
    );

    await usuario.click(screen.getByRole("button", { name: "Adicionar espresso" }));

    expect(localStorage.getItem("belocafe.carrinho.bh")).toContain("Espresso");
  });

  it("remove a linha e reflete no armazenamento", async () => {
    gravarCarrinhoArmazenado("bh", [ESPRESSO]);

    render(
      <ProvedorCarrinho slugUnidade="bh">
        <Sonda />
      </ProvedorCarrinho>,
    );

    await usuario.click(screen.getByRole("button", { name: "Remover Espresso" }));

    expect(screen.getByText("total: 0")).toBeInTheDocument();
    expect(localStorage.getItem("belocafe.carrinho.bh")).not.toContain("Espresso");
  });

  it("recusa uso fora do provedor", () => {
    const silenciarErro = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<Sonda />)).toThrow(
      "useCarrinho precisa estar dentro de ProvedorCarrinho.",
    );

    silenciarErro.mockRestore();
  });
});
