import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AvisoHomologacao } from "./aviso-homologacao";

describe("identificação do ambiente de testes", () => {
  it("informa que os pedidos são simulados e não há cobrança nem entrega", () => {
    render(<AvisoHomologacao ambiente="homologacao" />);
    expect(screen.getByRole("note")).toHaveTextContent(
      "Ambiente de testes — pedidos simulados, sem cobrança ou entrega.",
    );
  });

  it.each([undefined, "producao", "desenvolvimento"])(
    "não exibe aviso fora da homologação (%s)",
    (ambiente) => {
      render(<AvisoHomologacao ambiente={ambiente} />);
      expect(screen.queryByRole("note")).not.toBeInTheDocument();
    },
  );
});
