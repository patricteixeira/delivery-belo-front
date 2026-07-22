"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  consultarSessao,
  sair,
} from "@/dominios/autenticacao/api-autenticacao";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

export function useSessaoAdministrativa(retorno: string) {
  const roteador = useRouter();
  const clienteConsultas = useQueryClient();
  const redirecionamentoIniciado = useRef(false);
  const [sessaoEncerrada, setSessaoEncerrada] = useState(false);
  const consultaSessao = useQuery({
    queryKey: ["sessao"],
    queryFn: consultarSessao,
    enabled: !sessaoEncerrada,
  });
  const mutacaoSaida = useMutation({
    mutationFn: sair,
    onSuccess: () => setSessaoEncerrada(true),
  });
  const sessaoExpirada =
    consultaSessao.error instanceof ErroApi &&
    consultaSessao.error.codigo === "NAO_AUTENTICADO";

  useEffect(() => {
    if (sessaoExpirada && !redirecionamentoIniciado.current) {
      redirecionamentoIniciado.current = true;
      clienteConsultas.clear();
      roteador.replace(
        `/administracao/entrar?retorno=${encodeURIComponent(retorno)}`,
      );
    }
  }, [clienteConsultas, retorno, roteador, sessaoExpirada]);

  useEffect(() => {
    if (sessaoEncerrada) {
      clienteConsultas.clear();
      roteador.replace("/administracao/entrar?saida=confirmada");
    }
  }, [clienteConsultas, roteador, sessaoEncerrada]);

  return {
    consultaSessao,
    mutacaoSaida,
    sessaoExpirada,
  };
}
