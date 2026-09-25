import { afterEach, describe, expect, it, vi } from "vitest";
import PaginaFinalizar from "./page";
vi.mock("@/dominios/cardapio-publico/api-cardapio-publico", () => ({
  lerCardapioParaCarrinho: vi.fn().mockResolvedValue({ categorias: [] }),
  lerInformacoesUnidade: vi.fn().mockResolvedValue({ slug: "bh" }),
}));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));
afterEach(() => vi.unstubAllEnvs());
describe("rota de finalização", () => {
  it("oferece checkout de BH somente na homologação", async () => {
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "homologacao");
    await expect(PaginaFinalizar({ params: Promise.resolve({ slug_unidade: "bh" }) })).resolves.toBeTruthy();
    await expect(PaginaFinalizar({ params: Promise.resolve({ slug_unidade: "sp" }) })).rejects.toThrow("404");
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "producao");
    await expect(PaginaFinalizar({ params: Promise.resolve({ slug_unidade: "bh" }) })).rejects.toThrow("404");
  });
});
