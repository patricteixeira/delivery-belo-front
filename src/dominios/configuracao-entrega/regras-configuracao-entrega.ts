import type {
  AlteracoesConfiguracaoEntrega,
  ConfiguracaoEntrega,
  FaixaFrete,
  ModoFrete,
  RegraFreteGratisCondicionado,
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
  faixas_distancia: { ate_km: string; valor: string; tempo_minutos: string }[];
  frete_gratis_distancia: boolean;
  frete_gratis_condicionado: RegraFreteGratisCondicionado;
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
  faixas_distancia?: string;
  frete_gratis_condicionado?: string;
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
    faixas_distancia: (configuracao.faixas_distancia ?? []).map((faixa) => ({ ...faixa, tempo_minutos: String(faixa.tempo_minutos) })),
    frete_gratis_distancia: configuracao.frete_gratis_distancia ?? false,
    frete_gratis_condicionado: configuracao.frete_gratis_condicionado ?? {
      ate_km: "",
      acima_subtotal: "",
    },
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
  const promocao = rascunho.frete_gratis_condicionado;
  if (promocao.ate_km.trim() || promocao.acima_subtotal.trim()) {
    const limite = normalizarMoeda(promocao.ate_km);
    if (!limite || limite.centavos < 1n || limite.centavos > 99999n || !normalizarMoeda(promocao.acima_subtotal)) {
      erros.frete_gratis_condicionado = "Informe a distância limite e o subtotal para o frete grátis.";
    }
  }

  if (!normalizarTempo(rascunho.tempo_estimado_retirada_min)) {
    erros.tempo_estimado_retirada_min = MENSAGEM_TEMPO;
  }
  if (!normalizarTempo(rascunho.tempo_estimado_entrega_min)) {
    erros.tempo_estimado_entrega_min = MENSAGEM_TEMPO;
  }

  if (rascunho.modo_frete === "fixo" && !normalizarMoeda(rascunho.valor_frete)) {
    erros.valor_frete = MENSAGEM_MOEDA;
  }

  if (rascunho.modo_frete === "por_distancia") {
    const limites = rascunho.faixas_distancia.map((faixa) => normalizarMoeda(faixa.ate_km));
    if (!limites.length) erros.faixas_distancia = "Cadastre ao menos uma faixa de distância.";
    else if (limites.some((limite) => !limite || limite.centavos < 1n || limite.centavos > 99999n)
      || rascunho.faixas_distancia.some((faixa) => !normalizarMoeda(faixa.valor) || !normalizarTempo(faixa.tempo_minutos))) {
      erros.faixas_distancia = "Confira a distância, a taxa e o prazo de cada faixa.";
    } else if (new Set(limites.map((limite) => limite?.texto)).size !== limites.length) {
      erros.faixas_distancia = "Cada limite de distância deve ser único.";
    }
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
  const limitePromocao = normalizarMoeda(rascunho.frete_gratis_condicionado.ate_km);
  const subtotalPromocao = normalizarMoeda(rascunho.frete_gratis_condicionado.acima_subtotal);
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
    ...(rascunho.modo_frete === "por_distancia" ? {
      faixas_distancia: rascunho.faixas_distancia.map((faixa) => ({
        ate_km: normalizarMoeda(faixa.ate_km)!.texto,
        valor: normalizarMoeda(faixa.valor)!.texto,
        tempo_minutos: normalizarTempo(faixa.tempo_minutos)!,
      })).sort((a, b) => Number(a.ate_km) - Number(b.ate_km)),
      frete_gratis_distancia: rascunho.frete_gratis_distancia,
    } : {}),
    frete_gratis_condicionado: limitePromocao && subtotalPromocao
      ? { ate_km: limitePromocao.texto, acima_subtotal: subtotalPromocao.texto }
      : null,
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
  const base = { frete_gratis_condicionado: null, ...configuracaoBase };
  const alteracoes: AlteracoesConfiguracaoEntrega = {};
  const campos = Object.keys(configuracaoAtual) as (keyof ConfiguracaoEntrega)[];

  for (const campo of campos) {
    if (
      JSON.stringify(base[campo]) !==
      JSON.stringify(configuracaoAtual[campo])
    ) {
      Object.assign(alteracoes, { [campo]: configuracaoAtual[campo] });
    }
  }

  return alteracoes;
}
