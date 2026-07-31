import type {
  AlteracoesConfiguracaoEntrega,
  ConfiguracaoEntrega,
  FaixaFrete,
  ModoFrete,
} from "@/dominios/configuracao-entrega/tipos";

export interface FaixaFreteRascunho {
  ate_subtotal: string;
  valor: string;
}

export interface RascunhoConfiguracaoEntrega {
  aceita_retirada: boolean;
  aceita_entrega: boolean;
  modo_frete: ModoFrete;
  valor_frete: string;
  faixas_frete: FaixaFreteRascunho[];
  tempo_estimado_retirada_min: string;
  tempo_estimado_entrega_min: string;
}

export interface ErroFaixaFrete {
  ate_subtotal?: string;
  valor?: string;
}

export interface ErrosRascunhoConfiguracao {
  valor_frete?: string;
  faixas_frete?: string;
  faixas?: ErroFaixaFrete[];
  tempo_estimado_retirada_min?: string;
  tempo_estimado_entrega_min?: string;
}

interface MoedaNormalizada {
  texto: string;
  centavos: bigint;
}

const MENSAGEM_MOEDA = "Informe um valor positivo com até duas casas decimais.";
const MENSAGEM_TEMPO = "Informe um tempo entre 1 e 1440 minutos.";

function normalizarMoeda(valor: string): MoedaNormalizada | undefined {
  const entrada = valor.trim().replace(",", ".");
  const correspondencia = /^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(entrada);

  if (!correspondencia) {
    return undefined;
  }

  const inteiro = correspondencia[1]!;
  const decimais = (correspondencia[2] ?? "").padEnd(2, "0");
  const inteiroSemZeros = inteiro.replace(/^0+(?=\d)/, "");
  return {
    texto: `${inteiroSemZeros}.${decimais}`,
    centavos: BigInt(inteiroSemZeros) * 100n + BigInt(decimais),
  };
}

function normalizarTempo(valor: string): number | undefined {
  if (!/^\d+$/.test(valor.trim())) {
    return undefined;
  }

  const minutos = Number(valor);
  return minutos >= 1 && minutos <= 1440 ? minutos : undefined;
}

export function criarRascunhoConfiguracao(
  configuracao: ConfiguracaoEntrega,
): RascunhoConfiguracaoEntrega {
  return {
    ...configuracao,
    faixas_frete: configuracao.faixas_frete.map((faixa) => ({ ...faixa })),
    tempo_estimado_retirada_min: String(
      configuracao.tempo_estimado_retirada_min,
    ),
    tempo_estimado_entrega_min: String(
      configuracao.tempo_estimado_entrega_min,
    ),
  };
}

export function validarRascunhoConfiguracao(
  rascunho: RascunhoConfiguracaoEntrega,
): ErrosRascunhoConfiguracao {
  const erros: ErrosRascunhoConfiguracao = {};

  if (!normalizarTempo(rascunho.tempo_estimado_retirada_min)) {
    erros.tempo_estimado_retirada_min = MENSAGEM_TEMPO;
  }
  if (!normalizarTempo(rascunho.tempo_estimado_entrega_min)) {
    erros.tempo_estimado_entrega_min = MENSAGEM_TEMPO;
  }

  if (rascunho.modo_frete === "fixo" && !normalizarMoeda(rascunho.valor_frete)) {
    erros.valor_frete = MENSAGEM_MOEDA;
  }

  if (rascunho.modo_frete === "por_faixa") {
    if (!rascunho.faixas_frete.length) {
      erros.faixas_frete = "Informe ao menos uma faixa de frete.";
      return erros;
    }

    const limitesValidos: string[] = [];
    erros.faixas = rascunho.faixas_frete.map((faixa) => {
      const erroFaixa: ErroFaixaFrete = {};
      const limite = normalizarMoeda(faixa.ate_subtotal);
      const valor = normalizarMoeda(faixa.valor);

      if (!limite) {
        erroFaixa.ate_subtotal = MENSAGEM_MOEDA;
      } else {
        limitesValidos.push(limite.texto);
      }
      if (!valor) {
        erroFaixa.valor = MENSAGEM_MOEDA;
      }
      return erroFaixa;
    });

    if (new Set(limitesValidos).size !== limitesValidos.length) {
      erros.faixas_frete = "Cada limite de subtotal deve ser único.";
    } else if (erros.faixas.some((erro) => erro.ate_subtotal || erro.valor)) {
      erros.faixas_frete = "Revise as faixas incompletas ou inválidas.";
    }
  }

  return erros;
}

function normalizarFaixas(faixas: FaixaFreteRascunho[]): FaixaFrete[] {
  return faixas
    .map((faixa) => ({
      limite: normalizarMoeda(faixa.ate_subtotal)!,
      valor: normalizarMoeda(faixa.valor)!,
    }))
    .sort((primeira, segunda) =>
      primeira.limite.centavos < segunda.limite.centavos
        ? -1
        : primeira.limite.centavos > segunda.limite.centavos
          ? 1
          : 0,
    )
    .map((faixa) => ({
      ate_subtotal: faixa.limite.texto,
      valor: faixa.valor.texto,
    }));
}

function normalizarRascunho(
  rascunho: RascunhoConfiguracaoEntrega,
): ConfiguracaoEntrega {
  return {
    aceita_retirada: rascunho.aceita_retirada,
    aceita_entrega: rascunho.aceita_entrega,
    modo_frete: rascunho.modo_frete,
    valor_frete:
      rascunho.modo_frete === "fixo"
        ? normalizarMoeda(rascunho.valor_frete)!.texto
        : "0.00",
    faixas_frete:
      rascunho.modo_frete === "por_faixa"
        ? normalizarFaixas(rascunho.faixas_frete)
        : [],
    tempo_estimado_retirada_min: normalizarTempo(
      rascunho.tempo_estimado_retirada_min,
    )!,
    tempo_estimado_entrega_min: normalizarTempo(
      rascunho.tempo_estimado_entrega_min,
    )!,
  };
}

export function obterAlteracoesConfiguracao(
  configuracaoBase: ConfiguracaoEntrega,
  rascunho: RascunhoConfiguracaoEntrega,
): AlteracoesConfiguracaoEntrega {
  const configuracaoAtual = normalizarRascunho(rascunho);
  const alteracoes: AlteracoesConfiguracaoEntrega = {};
  const campos = Object.keys(configuracaoAtual) as (keyof ConfiguracaoEntrega)[];

  for (const campo of campos) {
    if (
      JSON.stringify(configuracaoBase[campo]) !==
      JSON.stringify(configuracaoAtual[campo])
    ) {
      Object.assign(alteracoes, { [campo]: configuracaoAtual[campo] });
    }
  }

  return alteracoes;
}
