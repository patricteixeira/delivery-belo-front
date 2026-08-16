import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import PaginaProduto from "@/app/(publico)/[slug_unidade]/produto/[produto_id]/page";
import { ProvedorCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { servidor } from "@/testes/msw/servidor";

const ORIGEM = "http://127.0.0.1:8000";

const BOWL = {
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
};

function prepararProduto() {
  servidor.use(
    http.get(`${ORIGEM}/api/unidades/bh/produtos/20/`, () => HttpResponse.json(BOWL)),
  );
}

async function renderizarProduto(produtoId = "20") {
  const elemento = await PaginaProduto({
    params: Promise.resolve({ slug_unidade: "bh", produto_id: produtoId }),
  });

  return render(<ProvedorCarrinho slugUnidade="bh">{elemento}</ProvedorCarrinho>);
}

describe("página de produto", () => {
  it("apresenta nome, descrição, preço e grupos", async () => {
    prepararProduto();
    await renderizarProduto();

    expect(screen.getByRole("heading", { name: "Bowl", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Bowl montado pelo cliente.")).toBeInTheDocument();
    expect(screen.getByText("R$ 24,00", { selector: "p" })).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: /Escolha uma proteína/ }),
    ).toBeInTheDocument();
  });

  it("identifica a categoria do produto", async () => {
    prepararProduto();
    await renderizarProduto();

    expect(screen.getByText("Brunch")).toBeInTheDocument();
  });

  it("oferece retorno ao cardápio da unidade", async () => {
    prepararProduto();
    await renderizarProduto();

    expect(screen.getByRole("link", { name: /cardápio/i })).toHaveAttribute(
      "href",
      "/bh",
    );
  });

  it("reserva o espaço da foto", async () => {
    prepararProduto();
    await renderizarProduto();

    expect(screen.getByTestId("slot-foto")).toBeInTheDocument();
  });

  it("trata identificador não numérico como não encontrado", async () => {
    await expect(renderizarProduto("abc")).rejects.toThrow();
  });

  it("trata 404 do backend como não encontrado", async () => {
    servidor.use(
      http.get(`${ORIGEM}/api/unidades/bh/produtos/99/`, () =>
        HttpResponse.json(
          { erro: { codigo: "NAO_ENCONTRADO", mensagem: "Recurso não encontrado." } },
          { status: 404 },
        ),
      ),
    );

    await expect(renderizarProduto("99")).rejects.toThrow();
  });
});
