import { render, screen } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DialogoProduto } from "@/dominios/cardapio-publico/dialogo-produto";

const voltar = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: voltar }),
}));

describe("diálogo do produto", () => {
  beforeEach(() => {
    voltar.mockClear();

    // jsdom não implementa showModal. O substituto precisa marcar `open`, senão o
    // conteúdo do diálogo fica inacessível e o teste passaria a medir o mock.
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.open = true;
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.open = false;
    });
  });

  it("apresenta o conteúdo dentro de um diálogo rotulado", () => {
    render(
      <DialogoProduto>
        <h1>Bowl</h1>
      </DialogoProduto>,
    );

    expect(screen.getByRole("heading", { name: "Bowl" })).toBeInTheDocument();
    expect(screen.getByLabelText("Detalhe do produto")).toBeInTheDocument();
  });

  it("abre como modal ao montar", () => {
    render(
      <DialogoProduto>
        <h1>Bowl</h1>
      </DialogoProduto>,
    );

    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
  });

  it("oferece fechar e volta na história", async () => {
    render(
      <DialogoProduto>
        <h1>Bowl</h1>
      </DialogoProduto>,
    );

    await usuario.click(screen.getByRole("button", { name: /fechar/i }));

    expect(voltar).toHaveBeenCalled();
  });
});
