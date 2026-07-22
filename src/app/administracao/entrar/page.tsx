import type { Metadata } from "next";

import { obterRetornoSeguro } from "@/dominios/autenticacao/retorno-seguro";
import { TelaEntrada } from "@/dominios/autenticacao/tela-entrada";

export const metadata: Metadata = {
  title: "Entrar no painel | Belô Café",
};

interface PropriedadesPaginaEntrada {
  searchParams: Promise<{
    retorno?: string | string[];
    saida?: string | string[];
  }>;
}

export default async function PaginaEntrada({
  searchParams,
}: PropriedadesPaginaEntrada) {
  const parametros = await searchParams;
  const retorno = Array.isArray(parametros.retorno)
    ? parametros.retorno[0]
    : parametros.retorno;
  const saida = Array.isArray(parametros.saida)
    ? parametros.saida[0]
    : parametros.saida;

  return (
    <TelaEntrada
      retorno={obterRetornoSeguro(retorno)}
      saidaConfirmada={saida === "confirmada"}
    />
  );
}
