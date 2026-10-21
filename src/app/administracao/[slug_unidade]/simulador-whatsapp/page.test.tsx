import { afterEach, describe, expect, it, vi } from "vitest";
import PaginaSimuladorWhatsapp from "./page";

vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));
vi.mock("@/dominios/unidades/shell-administrativo", () => ({ ShellAdministrativo: () => null }));
afterEach(() => vi.unstubAllEnvs());

describe("rota do simulador do WhatsApp", () => {
  it("existe só para BH em homologação ou desenvolvimento", async () => {
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "homologacao");
    await expect(PaginaSimuladorWhatsapp({ params: Promise.resolve({ slug_unidade: "bh" }) })).resolves.toBeTruthy();
    await expect(PaginaSimuladorWhatsapp({ params: Promise.resolve({ slug_unidade: "sp" }) })).rejects.toThrow("404");
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "desenvolvimento");
    await expect(PaginaSimuladorWhatsapp({ params: Promise.resolve({ slug_unidade: "bh" }) })).resolves.toBeTruthy();
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "producao");
    await expect(PaginaSimuladorWhatsapp({ params: Promise.resolve({ slug_unidade: "bh" }) })).rejects.toThrow("404");
  });
});
