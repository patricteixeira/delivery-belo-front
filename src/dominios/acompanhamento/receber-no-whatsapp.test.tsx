import { render, screen } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { solicitarVinculoWhatsapp } from "./api-acompanhamento";
import { ReceberNoWhatsapp } from "./receber-no-whatsapp";

vi.mock("./api-acompanhamento", () => ({ solicitarVinculoWhatsapp: vi.fn() }));
const solicitar = vi.mocked(solicitarVinculoWhatsapp);
const codigo = "a".repeat(24);

beforeEach(() => solicitar.mockReset());

it("leva ao WhatsApp com a url devolvida pelo servidor", async () => {
  solicitar.mockResolvedValue({ url: "https://wa.me/5531990971329?text=oi" });
  const navegar = vi.fn();
  render(<ReceberNoWhatsapp codigoPublico={codigo} navegar={navegar} />);

  expect(screen.getByText("Comprovante e avisos do pedido chegam no seu WhatsApp.")).toBeVisible();
  await usuario.click(screen.getByRole("button", { name: "Receber no WhatsApp" }));

  expect(solicitar).toHaveBeenCalledWith(codigo);
  expect(navegar).toHaveBeenCalledWith("https://wa.me/5531990971329?text=oi");
});

it("mostra erro recuperável quando o servidor recusa", async () => {
  solicitar.mockRejectedValueOnce(new ErroApi({
    status: 403, codigo: "SEM_PERMISSAO", mensagem: "Peça o código no aparelho em que o pedido foi feito.",
  }));
  const navegar = vi.fn();
  render(<ReceberNoWhatsapp codigoPublico={codigo} navegar={navegar} />);

  await usuario.click(screen.getByRole("button", { name: "Receber no WhatsApp" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Peça o código no aparelho em que o pedido foi feito.");
  expect(screen.getByRole("button", { name: "Receber no WhatsApp" })).toBeEnabled();
  expect(navegar).not.toHaveBeenCalled();
});
