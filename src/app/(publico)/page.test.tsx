import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PaginaEntrada from "@/app/(publico)/page";
import { CASAS } from "@/dominios/unidades-publicas/conteudo-casas";

describe("entrada editorial", () => {
  it("apresenta as duas casas", () => {
    render(<PaginaEntrada />);

    for (const casa of CASAS) {
      expect(screen.getByRole("heading", { name: casa.nome })).toBeInTheDocument();
    }
  });

  it("liga cada casa ao seu cardápio", () => {
    render(<PaginaEntrada />);

    for (const casa of CASAS) {
      const artigo = screen.getByRole("article", { name: casa.nome });

      expect(within(artigo).getByRole("link")).toHaveAttribute("href", `/${casa.slug}`);
    }
  });

  it("mostra endereço, horários e apresentação de cada casa", () => {
    render(<PaginaEntrada />);

    for (const casa of CASAS) {
      const artigo = screen.getByRole("article", { name: casa.nome });

      expect(artigo.textContent).toContain(casa.endereco);
      expect(artigo.textContent).toContain(casa.apresentacao);
      expect(artigo.textContent).toContain(casa.horarios[0]?.faixa ?? "");
    }
  });

  it("expõe um único título de nível 1", () => {
    render(<PaginaEntrada />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("não oferece nenhum caminho para capacidade inexistente", () => {
    render(<PaginaEntrada />);

    expect(screen.queryByRole("link", { name: /checkout|pagamento/i })).toBeNull();
  });
});
