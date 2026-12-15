import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { ListaCardapio } from "./lista-cardapio";

it("mostra a foto de cada prato na vitrine do combo", () => {
  render(<ListaCardapio slugUnidade="bh" categorias={[{
    id: 1, nome: "Combos", ordem: 1, produtos: [{
      id: 10, nome: "Dupla da casa", descricao: "", preco: "25.00", ordem: 1,
      eh_combo: true, chave_foto: "",
      itens_combo: [
        { id: 12, nome: "Pão de queijo", chave_foto: `envios/bh/${"a".repeat(32)}.webp` },
        { id: 13, nome: "Coadinho", chave_foto: `envios/bh/${"b".repeat(32)}.webp` },
      ],
    }],
  }]} />);
  const combo = within(screen.getByRole("article", { name: "Dupla da casa" }));
  expect(combo.getByRole("img", { name: "Pão de queijo" })).toBeVisible();
  expect(combo.getByRole("img", { name: "Coadinho" })).toBeVisible();
  expect(combo.getByText(/25,00/)).toBeVisible();
});

