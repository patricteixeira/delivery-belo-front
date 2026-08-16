import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";

import { servidor } from "@/testes/msw/servidor";

// A origem é lida sob demanda pelo cliente HTTP e pelo leitor público, portanto
// definir aqui basta para todos os testes que atravessam a fronteira HTTP.
process.env.NEXT_PUBLIC_ORIGEM_API ??= "http://127.0.0.1:8000";

beforeAll(() => servidor.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  servidor.resetHandlers();
});
afterAll(() => servidor.close());
