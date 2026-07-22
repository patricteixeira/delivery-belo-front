"use client";

import { createContext, useContext } from "react";

import type { UnidadeSessao } from "@/dominios/autenticacao/tipos";

const ContextoUnidadeAtual = createContext<UnidadeSessao | null>(null);

interface PropriedadesProvedorUnidadeAtual {
  unidade: UnidadeSessao;
  children: React.ReactNode;
}

export function ProvedorUnidadeAtual({
  unidade,
  children,
}: PropriedadesProvedorUnidadeAtual) {
  return (
    <ContextoUnidadeAtual.Provider value={unidade}>
      {children}
    </ContextoUnidadeAtual.Provider>
  );
}

export function useUnidadeAtual(): UnidadeSessao {
  const unidade = useContext(ContextoUnidadeAtual);

  if (!unidade) {
    throw new Error("A unidade atual precisa estar definida no shell administrativo.");
  }

  return unidade;
}
