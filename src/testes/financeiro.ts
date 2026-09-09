export const resumoFinanceiro = {
  faturamento_confirmado: "73.00",
  pedidos_validos: 2,
  ticket_medio: "36.50",
  subtotal_itens: "70.00",
  descontos: "5.00",
  taxas_entrega: "8.00",
  valor_estornado: "30.00",
  pedidos_estornados: 1,
};

export const financeiroBh = {
  unidade: { slug: "bh", nome: "Belô Café BH" },
  periodo: {
    inicio: "2026-09-01",
    fim: "2026-09-02",
    fuso_horario: "America/Sao_Paulo",
  },
  dados_simulados: true,
  resumo: resumoFinanceiro,
  dias: [
    { data: "2026-09-01", ...resumoFinanceiro },
    {
      data: "2026-09-02",
      faturamento_confirmado: "0.00",
      pedidos_validos: 0,
      ticket_medio: "0.00",
      subtotal_itens: "0.00",
      descontos: "0.00",
      taxas_entrega: "0.00",
      valor_estornado: "0.00",
      pedidos_estornados: 0,
    },
  ],
  produtos: [{ nome: "Café da casa", quantidade: 3, valor_itens: "70.00" }],
  categorias: [{ nome: "Bebidas", quantidade: 3, valor_itens: "70.00" }],
};

export const financeiroComparativo = {
  periodo: { inicio: "2026-09-01", fim: "2026-09-02" },
  dados_simulados: true,
  resumo: resumoFinanceiro,
  unidades: [
    {
      unidade: financeiroBh.unidade,
      fuso_horario: "America/Sao_Paulo",
      resumo: resumoFinanceiro,
    },
  ],
};
