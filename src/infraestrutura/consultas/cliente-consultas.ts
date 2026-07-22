import { QueryClient } from "@tanstack/react-query";

import { ErroApi } from "@/infraestrutura/api/cliente-api";

export function deveRepetirConsulta(
  quantidadeFalhas: number,
  erro: unknown,
): boolean {
  if (quantidadeFalhas >= 1) {
    return false;
  }

  if (erro instanceof ErroApi) {
    return erro.status >= 500;
  }

  return true;
}

export function criarClienteConsultas(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: deveRepetirConsulta,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        staleTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
