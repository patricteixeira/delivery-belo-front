import { render, screen } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SelecaoAdicionais } from "@/dominios/cardapio-publico/selecao-adicionais";
import type { GrupoAdicionalPublico } from "@/dominios/cardapio-publico/tipos";

const GRUPOS: GrupoAdicionalPublico[] = [
  {
    id: 5,
    nome: "Escolha uma proteína",
    minimo_selecoes: 1,
    maximo_selecoes: 1,
    adicionais: [
      { id: 31, nome: "Frango", acrescimo_preco: "8.00" },
      { id: 32, nome: "Tofu", acrescimo_preco: "7.00" },
    ],
  },
  {
    id: 6,
    nome: "Extras",
    minimo_selecoes: 0,
    maximo_selecoes: 1,
    adicionais: [{ id: 41, nome: "Ovo", acrescimo_preco: "3.00" }],
  },
];

describe("seleção de adicionais", () => {
  it("apresenta cada grupo com seus adicionais e acréscimos", () => {
    render(<SelecaoAdicionais grupos={GRUPOS} selecionados={[]} aoAlternar={vi.fn()} />);

    expect(
      screen.getByRole("group", { name: /Escolha uma proteína/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Frango/ })).toBeInTheDocument();
    expect(screen.getByText(/8,00/)).toBeInTheDocument();
  });

  it("distingue grupo obrigatório de opcional sem depender de cor", () => {
    render(<SelecaoAdicionais grupos={GRUPOS} selecionados={[]} aoAlternar={vi.fn()} />);

    expect(
      screen.getByRole("group", { name: /Escolha uma proteína/ }).textContent,
    ).toMatch(/obrigatório/i);
    expect(screen.getByRole("group", { name: /Extras/ }).textContent).toMatch(
      /opcional/i,
    );
  });

  it("avisa a alternância ao clicar", async () => {
    const aoAlternar = vi.fn();
    render(
      <SelecaoAdicionais grupos={GRUPOS} selecionados={[]} aoAlternar={aoAlternar} />,
    );

    await usuario.click(screen.getByRole("checkbox", { name: /Frango/ }));

    expect(aoAlternar).toHaveBeenCalledWith(31);
  });

  it("desabilita as opções restantes ao atingir o máximo, com explicação visível", () => {
    render(
      <SelecaoAdicionais grupos={GRUPOS} selecionados={[31]} aoAlternar={vi.fn()} />,
    );

    expect(screen.getByRole("checkbox", { name: /Tofu/ })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /Frango/ })).toBeEnabled();
    expect(
      screen.getByRole("group", { name: /Escolha uma proteína/ }).textContent,
    ).toMatch(/limite de 1/i);
  });

  it("mantém marcável a opção já escolhida para permitir troca", () => {
    render(
      <SelecaoAdicionais grupos={GRUPOS} selecionados={[31]} aoAlternar={vi.fn()} />,
    );

    expect(screen.getByRole("checkbox", { name: /Frango/ })).toBeChecked();
  });
});
