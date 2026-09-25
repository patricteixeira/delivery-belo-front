import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { EntradaCliente } from "./entrada-cliente";
import { entrarPorLink } from "./api-cliente";
const substituir = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: substituir }) }));
vi.mock("./api-cliente", () => ({ entrarPorLink: vi.fn() }));
beforeEach(() => { vi.clearAllMocks(); window.history.replaceState(null, "", "/bh/identificar#cliente=" + "a".repeat(43)); });
it("retira o segredo da URL e troca por sessão uma única vez, inclusive no Strict Mode", async () => {
  vi.mocked(entrarPorLink).mockResolvedValue(undefined);
  render(<StrictMode><EntradaCliente /></StrictMode>);
  await waitFor(() => expect(substituir).toHaveBeenCalledWith("/bh"));
  expect(entrarPorLink).toHaveBeenCalledOnce();
  expect(entrarPorLink).toHaveBeenCalledWith("a".repeat(43));
  expect(window.location.hash).toBe("");
});
it("explica link inválido sem expor o código nem impedir compra sem cadastro", async () => {
  vi.mocked(entrarPorLink).mockRejectedValue(new Error("Este link expirou ou já foi usado."));
  render(<EntradaCliente />);
  expect(await screen.findByRole("alert")).toHaveTextContent("expirou");
  expect(screen.getByRole("link", { name: "Continuar sem recuperar cadastro" })).toHaveAttribute("href", "/bh");
  expect(substituir).not.toHaveBeenCalled();
});
