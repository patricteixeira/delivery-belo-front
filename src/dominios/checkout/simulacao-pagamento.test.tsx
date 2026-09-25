import { render, screen, waitFor } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SimulacaoPagamento } from "./simulacao-pagamento";
import { simularPagamentoBh } from "./checkout";
vi.mock("./checkout", () => ({ simularPagamentoBh: vi.fn() }));
beforeEach(() => vi.clearAllMocks());

describe("pagamento simulado", () => {
  it("exige ação explícita e atualiza o acompanhamento somente após confirmação", async () => {
    vi.mocked(simularPagamentoBh).mockResolvedValue({ codigo_publico: "a".repeat(24) });
    const atualizar = vi.fn();
    render(<SimulacaoPagamento codigoPublico={"a".repeat(24)} aoConfirmar={atualizar} />);
    expect(simularPagamentoBh).not.toHaveBeenCalled();
    await usuario.click(screen.getByRole("button", { name: "Simular pagamento aprovado" }));
    await waitFor(() => expect(atualizar).toHaveBeenCalledOnce());
    expect(screen.getByRole("status")).toHaveTextContent("sem movimentar dinheiro");
  });

  it("mantém opção de tentar novamente se a confirmação falhar", async () => {
    vi.mocked(simularPagamentoBh).mockRejectedValue(new Error("indisponível"));
    const atualizar = vi.fn();
    render(<SimulacaoPagamento codigoPublico={"a".repeat(24)} aoConfirmar={atualizar} />);
    await usuario.click(screen.getByRole("button", { name: "Simular pagamento aprovado" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível confirmar");
    expect(atualizar).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Simular pagamento aprovado" })).toBeEnabled();
  });
});
