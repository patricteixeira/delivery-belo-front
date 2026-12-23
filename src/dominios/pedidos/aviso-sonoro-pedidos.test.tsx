import {render} from "@testing-library/react";
import {it, expect, vi} from "vitest";
import { AvisoSonoroPedidos } from "./aviso-sonoro-pedidos";

it("toca uma vez por nova pendência sem repetir a cada atualização", () => {
  const pausar = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  const tocar = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  const {rerender, unmount} = render(<AvisoSonoroPedidos pedidos={[]} />);
  const alerta = [{codigo: "impressao", mensagem: "Confira BH-112"}];
  rerender(<AvisoSonoroPedidos pedidos={[]} alertas={alerta} />);
  rerender(<AvisoSonoroPedidos pedidos={[]} alertas={[...alerta]} />);
  expect(tocar).toHaveBeenCalledTimes(1);
  unmount();
  tocar.mockRestore();
  pausar.mockRestore();
});
