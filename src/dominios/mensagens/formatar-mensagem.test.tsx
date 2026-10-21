import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { FormatarMensagem } from "./formatar-mensagem";

it("formata negrito, itálico e links sem HTML cru", () => {
  const { container } = render(
    <FormatarMensagem
      texto={"*Pagamento confirmado.*\n_ambiente de testes_\nAcompanhe: https://belo.teste/bh/pedido/abc\n<b>sem html</b>"}
    />,
  );

  expect(screen.getByText("Pagamento confirmado.").tagName).toBe("STRONG");
  expect(screen.getByText("ambiente de testes").tagName).toBe("EM");
  expect(screen.getByRole("link", { name: "https://belo.teste/bh/pedido/abc" })).toHaveAttribute(
    "href",
    "https://belo.teste/bh/pedido/abc",
  );
  expect(container.querySelector("b")).toBeNull();
  expect(container).toHaveTextContent("<b>sem html</b>");
});

it("transforma caminhos do próprio site em links", () => {
  render(<FormatarMensagem texto={"Abra /bh/identificar#cliente=abc agora"} />);

  expect(screen.getByRole("link", { name: "/bh/identificar#cliente=abc" })).toHaveAttribute(
    "href",
    "/bh/identificar#cliente=abc",
  );
});

it("preserva as quebras de linha", () => {
  const { container } = render(<FormatarMensagem texto={"primeira\nsegunda"} />);

  expect(container.querySelectorAll("br")).toHaveLength(1);
});
