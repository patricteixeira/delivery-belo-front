"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";

interface PropriedadesProvedorConsultas {
  children: React.ReactNode;
}

export function ProvedorConsultas({
  children,
}: PropriedadesProvedorConsultas) {
  const [clienteConsultas] = useState(criarClienteConsultas);

  return (
    <QueryClientProvider client={clienteConsultas}>
      {children}
    </QueryClientProvider>
  );
}
