const RETORNO_PADRAO = "/administracao";

export function obterRetornoSeguro(retorno: string | null | undefined): string {
  if (
    !retorno ||
    !retorno.startsWith("/administracao") ||
    retorno.startsWith("//")
  ) {
    return RETORNO_PADRAO;
  }

  return retorno;
}
