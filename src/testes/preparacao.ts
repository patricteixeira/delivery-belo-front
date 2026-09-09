import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";

import { servidor } from "@/testes/msw/servidor";

// `next/font/local` é resolvido pelo compilador do Next, que não roda aqui. O dublê
// devolve a mesma forma que o layout consome: a classe do CSS e o nome da variável.
vi.mock("next/font/local", () => ({
  default: ({ variable }: { variable?: string }) => ({
    className: "fonte-de-teste",
    variable: variable ?? "--fonte-de-teste",
    style: { fontFamily: "Synapsis" },
  }),
}));

// A origem é lida sob demanda pelo cliente HTTP e pelo leitor público, portanto
// definir aqui basta para todos os testes que atravessam a fronteira HTTP.
process.env.NEXT_PUBLIC_ORIGEM_API ??= "http://127.0.0.1:8000";

beforeAll(() => servidor.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  servidor.resetHandlers();
});
afterAll(() => servidor.close());
