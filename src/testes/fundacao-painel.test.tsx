import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PaginaAdministracao from "@/app/administracao/page";

describe("fundação do painel administrativo", () => {
  it("apresenta uma página estrutural acessível sem simular operações prontas", () => {
    render(<PaginaAdministracao />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Painel administrativo",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "A fundação técnica está pronta. As operações serão construídas por TDD.",
      ),
    ).toBeInTheDocument();
    const marcoScaffold = screen.getByText("Scaffold").closest("li");
    expect(marcoScaffold).not.toBeNull();
    expect(within(marcoScaffold!).getByText("Concluído")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
