export type ModoFrete = "fixo" | "gratis" | "por_faixa" | "por_distancia";

export interface FaixaFrete {
  ate_subtotal: string;
  valor: string;
}

export interface FaixaDistancia {
  ate_km: string;
  valor: string;
  tempo_minutos: number;
}

export interface RegraFreteGratisCondicionado {
  ate_km: string;
  acima_subtotal: string;
}

export interface ConfiguracaoEntrega {
  aceita_retirada: boolean;
  aceita_entrega: boolean;
  modo_frete: ModoFrete;
  valor_frete: string;
  faixas_frete: FaixaFrete[];
  faixas_distancia?: FaixaDistancia[];
  frete_gratis_distancia?: boolean;
  frete_gratis_condicionado?: RegraFreteGratisCondicionado | null;
  tempo_estimado_retirada_min: number;
  tempo_estimado_entrega_min: number;
}

export type AlteracoesConfiguracaoEntrega = Partial<ConfiguracaoEntrega>;
