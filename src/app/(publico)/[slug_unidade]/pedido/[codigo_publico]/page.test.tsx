import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PaginaPedido, { metadata } from "./page";
import configuracaoNext from "../../../../../../next.config";

vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NAO_ENCONTRADO"); } }));
vi.mock("@/dominios/acompanhamento/acompanhamento-pedido", () => ({
  AcompanhamentoPedido: () => <section aria-label="Acompanhamento do pedido" />,
}));

describe("página de acompanhamento", () => {
  it("oferece acompanhamento e retorno ao cardápio de BH", async () => {
    render(await PaginaPedido({ params: Promise.resolve({ slug_unidade: "bh", codigo_publico: "a".repeat(24) }) }));
    expect(screen.getByRole("heading", { level: 1, name: "Acompanhe seu pedido" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Voltar ao cardápio de BH" })).toHaveAttribute("href", "/bh");
    expect(screen.getByRole("region", { name: "Acompanhamento do pedido" })).toBeVisible();
  });
  it.each([
    { slug_unidade: "sp", codigo_publico: "a".repeat(24) },
    { slug_unidade: "bh", codigo_publico: "1" },
  ])("não ativa SP nem aceita identificador interno: %j", async (params) => {
    await expect(PaginaPedido({ params: Promise.resolve(params) })).rejects.toThrow("NAO_ENCONTRADO");
  });
  it("não permite indexação nem envio do link como referência", () => {
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(metadata.referrer).toBe("no-referrer");
  });
  it("protege também a referência HTTP antes de carregar a página", async () => {
    const regras = await configuracaoNext.headers?.();
    expect(regras).toContainEqual(expect.objectContaining({
      source: "/bh/pedido/:codigo_publico",
      headers: expect.arrayContaining([
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
      ]),
    }));
  });
});
