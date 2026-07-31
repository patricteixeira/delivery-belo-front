import { describe, expect, it } from "vitest";

import {
  criarRascunhoConfiguracao,
  obterAlteracoesConfiguracao,
  validarRascunhoConfiguracao,
} from "@/dominios/configuracao-entrega/regras-configuracao-entrega";
import type { ConfiguracaoEntrega } from "@/dominios/configuracao-entrega/tipos";

const configuracaoFixa: ConfiguracaoEntrega = {
  aceita_retirada: true,
  aceita_entrega: true,
  modo_frete: "fixo",
  valor_frete: "9.50",
  faixas_frete: [],
  tempo_estimado_retirada_min: 20,
  tempo_estimado_entrega_min: 50,
};

describe("regras da configuração de entrega", () => {
  it("mantém dinheiro como texto e envia somente o campo realmente alterado", () => {
    const rascunho = criarRascunhoConfiguracao(configuracaoFixa);
    rascunho.valor_frete = "10,75";

    expect(obterAlteracoesConfiguracao(configuracaoFixa, rascunho)).toEqual({
      valor_frete: "10.75",
    });
  });

  it("normaliza campos incompatíveis quando o modo muda", () => {
    const rascunho = criarRascunhoConfiguracao(configuracaoFixa);
    rascunho.modo_frete = "por_faixa";
    rascunho.faixas_frete = [
      { ate_subtotal: "100,00", valor: "4" },
      { ate_subtotal: "50", valor: "8,00" },
    ];

    expect(obterAlteracoesConfiguracao(configuracaoFixa, rascunho)).toEqual({
      modo_frete: "por_faixa",
      valor_frete: "0.00",
      faixas_frete: [
        { ate_subtotal: "50.00", valor: "8.00" },
        { ate_subtotal: "100.00", valor: "4.00" },
      ],
    });
  });

  it("recusa faixa incompleta, negativa ou repetida e tempos fora do contrato", () => {
    const rascunho = criarRascunhoConfiguracao(configuracaoFixa);
    rascunho.modo_frete = "por_faixa";
    rascunho.tempo_estimado_retirada_min = "0";
    rascunho.tempo_estimado_entrega_min = "1441";
    rascunho.faixas_frete = [
      { ate_subtotal: "50", valor: "-1" },
      { ate_subtotal: "50,00", valor: "" },
    ];

    expect(validarRascunhoConfiguracao(rascunho)).toMatchObject({
      tempo_estimado_retirada_min: "Informe um tempo entre 1 e 1440 minutos.",
      tempo_estimado_entrega_min: "Informe um tempo entre 1 e 1440 minutos.",
      faixas_frete: "Cada limite de subtotal deve ser único.",
    });
  });

  it("exige ao menos uma faixa no frete por faixa", () => {
    const rascunho = criarRascunhoConfiguracao(configuracaoFixa);
    rascunho.modo_frete = "por_faixa";

    expect(validarRascunhoConfiguracao(rascunho)).toMatchObject({
      faixas_frete: "Informe ao menos uma faixa de frete.",
    });
  });
});
