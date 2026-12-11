import { randomBytes } from "node:crypto";

import { type NextRequest, NextResponse } from "next/server";

import { obterOrigemApi } from "@/infraestrutura/ambiente/origem-api";

export function proxy(requisicao: NextRequest) {
  const nonce = randomBytes(18).toString("base64");
  const origemApi = obterOrigemApi();
  const origemFotos = new URL(process.env.NEXT_PUBLIC_BASE_FOTOS ?? "/cardapio", origemApi);
  const fotosExternas = origemFotos.protocol === "https:" || origemFotos.protocol === "http:"
    ? ` ${origemFotos.origin}`
    : "";
  const modoDesenvolvimento = process.env.NODE_ENV === "development";
  const politica = [
    "default-src 'self'",
    `script-src 'self' https://assets.pagseguro.com.br 'nonce-${nonce}' 'strict-dynamic'${modoDesenvolvimento ? " 'unsafe-eval'" : ""}`,
    // A impressão da cozinha e os gráficos financeiros usam estilos inline.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${origemApi}${fotosExternas}`,
    `connect-src 'self' ${origemApi}`,
    "font-src 'self'",
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
  ].join("; ");

  // O Next lê a política no pedido para aplicar o nonce ao HTML que renderiza.
  const cabecalhos = new Headers(requisicao.headers);
  cabecalhos.set("Content-Security-Policy", politica);
  const resposta = NextResponse.next({ request: { headers: cabecalhos } });
  resposta.headers.set("Content-Security-Policy", politica);
  return resposta;
}

export const config = {
  matcher: ["/((?!api/|_next/|cardapio/|sons/|favicon\\.ico|robots\\.txt|sitemap\\.xml).*)"],
};
