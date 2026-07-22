type AmbientePublico = Readonly<Record<string, string | undefined>>;

const MENSAGEM_CONFIGURACAO_INVALIDA =
  "NEXT_PUBLIC_ORIGEM_API deve conter somente uma origem HTTP válida.";

export function obterOrigemApi(
  ambiente: AmbientePublico = {
    NEXT_PUBLIC_ORIGEM_API: process.env.NEXT_PUBLIC_ORIGEM_API,
  },
): string {
  const valorConfigurado = ambiente.NEXT_PUBLIC_ORIGEM_API?.trim();

  if (!valorConfigurado) {
    throw new Error(MENSAGEM_CONFIGURACAO_INVALIDA);
  }

  try {
    const origem = new URL(valorConfigurado);
    const protocoloHttp = origem.protocol === "http:" || origem.protocol === "https:";
    const possuiCredenciais = Boolean(origem.username || origem.password);
    const possuiPartesAlemDaOrigem =
      origem.pathname !== "/" || Boolean(origem.search || origem.hash);

    if (!protocoloHttp || possuiCredenciais || possuiPartesAlemDaOrigem) {
      throw new Error(MENSAGEM_CONFIGURACAO_INVALIDA);
    }

    return origem.origin;
  } catch {
    throw new Error(MENSAGEM_CONFIGURACAO_INVALIDA);
  }
}
