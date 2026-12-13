import { http, HttpResponse, type RequestHandler } from "msw";

export const manipuladores: RequestHandler[] = [
  http.get("*/api/administracao/unidades/:unidade/pausa-cardapio/", () =>
    HttpResponse.json({ cardapio_pausado: false, estado_cardapio: "aberto" }),
  ),
];
