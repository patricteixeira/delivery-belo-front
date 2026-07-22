import { setupServer } from "msw/node";

import { manipuladores } from "@/testes/msw/manipuladores";

export const servidor = setupServer(...manipuladores);
