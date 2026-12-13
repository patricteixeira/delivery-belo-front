import { afterEach, describe, expect, it, vi } from "vitest";
import { lerInformacoesUnidade } from "@/dominios/cardapio-publico/api-cardapio-publico";
import PaginaFinalizar from "./page";
const informacoes = vi.hoisted(() => ({
  slug: "bh",
  aberto_agora: true,
  pagamento: { provedor: "pagbank" as const, chave_publica_cartao: "", sandbox: false },
}));
vi.mock("@/dominios/cardapio-publico/api-cardapio-publico", () => ({
  lerCardapioParaCarrinho: vi.fn().mockResolvedValue({ categorias: [] }),
  lerInformacoesUnidade: vi.fn().mockResolvedValue(informacoes),
}));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));
afterEach(() => vi.unstubAllEnvs());
describe("rota de finalização", () => {
  it("oferece checkout de BH na homologação e em produção com PagBank real", async () => {
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "homologacao");
    await expect(PaginaFinalizar({ params: Promise.resolve({ slug_unidade: "bh" }) })).resolves.toBeTruthy();
    await expect(PaginaFinalizar({ params: Promise.resolve({ slug_unidade: "sp" }) })).rejects.toThrow("404");
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "producao");
    await expect(PaginaFinalizar({ params: Promise.resolve({ slug_unidade: "bh" }) })).resolves.toBeTruthy();
    await expect(PaginaFinalizar({ params: Promise.resolve({ slug_unidade: "sp" }) })).rejects.toThrow("404");
  });
  it("bloqueia o checkout de produção se o PagBank estiver em sandbox", async () => {
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "producao");
    vi.mocked(lerInformacoesUnidade).mockResolvedValueOnce({
      ...informacoes, pagamento: { ...informacoes.pagamento, sandbox: true },
    } as Awaited<ReturnType<typeof lerInformacoesUnidade>>);
    await expect(PaginaFinalizar({ params: Promise.resolve({ slug_unidade: "bh" }) })).rejects.toThrow("404");
  });
});
