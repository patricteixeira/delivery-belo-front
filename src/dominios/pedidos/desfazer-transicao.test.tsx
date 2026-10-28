import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesfazerTransicao } from "./desfazer-transicao";

const agora = Date.parse("2026-10-21T15:00:00Z");
const expiraEm = new Date(agora + 10_000).toISOString();

beforeEach(() => {
  vi.useFakeTimers({ now: agora });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("desfazer pronto ou saída", () => {
  it("mostra Desfazer com contagem enquanto o aviso não saiu", () => {
    render(
      <DesfazerTransicao
        numero="BH-042"
        expiraEm={expiraEm}
        aoDesfazer={vi.fn()}
        desabilitado={false}
        avisaCliente
      />,
    );

    expect(screen.getByRole("button", { name: "Desfazer BH-042" })).toHaveTextContent(
      "Desfazer",
    );
    expect(screen.getByRole("status")).toHaveTextContent("Aviso ao cliente em 10 s");

    act(() => {
      vi.advanceTimersByTime(3_000);
    });

    expect(screen.getByRole("status")).toHaveTextContent("Aviso ao cliente em 7 s");
  });

  it("some quando o prazo termina", () => {
    render(
      <DesfazerTransicao
        numero="BH-042"
        expiraEm={expiraEm}
        aoDesfazer={vi.fn()}
        desabilitado={false}
        avisaCliente
      />,
    );

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(screen.queryByRole("button", { name: "Desfazer BH-042" })).not.toBeInTheDocument();
  });

  it("não aparece quando o prazo do servidor já passou", () => {
    render(
      <DesfazerTransicao
        numero="BH-042"
        expiraEm={new Date(agora - 1_000).toISOString()}
        aoDesfazer={vi.fn()}
        desabilitado={false}
        avisaCliente
      />,
    );

    expect(screen.queryByRole("button", { name: "Desfazer BH-042" })).not.toBeInTheDocument();
  });

  it("sem WhatsApp ligado não promete aviso ao cliente", () => {
    render(
      <DesfazerTransicao
        numero="BH-042"
        expiraEm={expiraEm}
        aoDesfazer={vi.fn()}
        desabilitado={false}
        avisaCliente={false}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Desfazer disponível por 10 s");
    expect(screen.queryByText(/Aviso ao cliente/)).not.toBeInTheDocument();
  });

  it("chama o desfazer ao tocar", () => {
    const aoDesfazer = vi.fn();
    render(
      <DesfazerTransicao
        numero="BH-042"
        expiraEm={expiraEm}
        aoDesfazer={aoDesfazer}
        desabilitado={false}
        avisaCliente
      />,
    );

    act(() => {
      screen.getByRole("button", { name: "Desfazer BH-042" }).click();
    });

    expect(aoDesfazer).toHaveBeenCalledOnce();
  });
});
