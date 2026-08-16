type AmbientePublico = Readonly<Record<string, string | undefined>>;

const MENSAGEM_CONFIGURACAO_INVALIDA =
  "NEXT_PUBLIC_ORIGEM_API deve conter somente uma origem HTTP válida.";

const MENSAGEM_CONFIGURACAO_SERVIDOR_INVALIDA =
  "ORIGEM_API_SERVIDOR deve conter somente uma origem HTTP válida.";

function normalizarOrigem(
  valorConfigurado: string | undefined,
  mensagemDeFalha: string,
): string {
  const valor = valorConfigurado?.trim();

  if (!valor) {
    throw new Error(mensagemDeFalha);
  }

  try {
    const origem = new URL(valor);
    const protocoloHttp = origem.protocol === "http:" || origem.protocol === "https:";
    const possuiCredenciais = Boolean(origem.username || origem.password);
    const possuiPartesAlemDaOrigem =
      origem.pathname !== "/" || Boolean(origem.search || origem.hash);

    if (!protocoloHttp || possuiCredenciais || possuiPartesAlemDaOrigem) {
      throw new Error(mensagemDeFalha);
    }

    return origem.origin;
  } catch {
    throw new Error(mensagemDeFalha);
  }
}

export function obterOrigemApi(
  ambiente: AmbientePublico = {
    NEXT_PUBLIC_ORIGEM_API: process.env.NEXT_PUBLIC_ORIGEM_API,
  },
): string {
  return normalizarOrigem(
    ambiente.NEXT_PUBLIC_ORIGEM_API,
    MENSAGEM_CONFIGURACAO_INVALIDA,
  );
}

// Sob Docker a origem alcançável pelo servidor do Next difere da origem
// alcançável pelo navegador; por isso a leitura pública tem variável própria.
export function obterOrigemApiServidor(
  ambiente: AmbientePublico = {
    ORIGEM_API_SERVIDOR: process.env.ORIGEM_API_SERVIDOR,
    NEXT_PUBLIC_ORIGEM_API: process.env.NEXT_PUBLIC_ORIGEM_API,
  },
): string {
  const dedicada = ambiente.ORIGEM_API_SERVIDOR?.trim();

  if (dedicada) {
    return normalizarOrigem(dedicada, MENSAGEM_CONFIGURACAO_SERVIDOR_INVALIDA);
  }

  return obterOrigemApi(ambiente);
}
