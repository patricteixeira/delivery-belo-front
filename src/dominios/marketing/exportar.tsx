import { useEffect, useId, useRef, useState } from "react";
import { clienteApi } from "@/infraestrutura/api/cliente-api";
import estilos from "./marketing.module.css";

const formatos = [
  [
    "xlsx",
    "Excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
  ["xls", "Excel antigo", "application/vnd.ms-excel"],
  ["csv", "Dados em colunas", "text/csv"],
  ["pdf", "Relatório para leitura", "application/pdf"],
  ["svg", "Imagem vetorial", "image/svg+xml"],
] as const;

type Opcoes = {
  rota: string;
  parametros: { filtro: string; busca: string } | { pessoa: string };
  total?: number;
  desativado?: boolean;
};

export function Exportar({ rota, parametros, total, desativado }: Opcoes) {
  const menu = useId();
  const [aberto, abrir] = useState(false);
  const [ocupado, preparar] = useState(false);
  const [erro, avisar] = useState(false);
  const pendente = useRef<AbortController | null>(null);
  const historico = "pessoa" in parametros;

  useEffect(() => () => pendente.current?.abort(), []);

  async function baixar([formato, , tipo]: (typeof formatos)[number]) {
    if (pendente.current || desativado) return;
    const controlador = new AbortController();
    pendente.current = controlador;
    preparar(true);
    avisar(false);
    try {
      const arquivo = await clienteApi.solicitar<Blob>(rota + "exportar/", {
        metodo: "POST",
        corpo: { ...parametros, formato },
        sinal: controlador.signal,
        arquivo: true,
      });
      if (controlador.signal.aborted) return;
      if (!arquivo.size || arquivo.type.split(";")[0] !== tipo)
        throw new Error("Arquivo inválido");
      const link = document.createElement("a");
      const data = new Date().toLocaleDateString("sv-SE", {
        timeZone: "America/Sao_Paulo",
      });
      const lista = historico ? "historico" : "clientes";
      link.download = `belo-${lista}-${data}.${formato}`;
      const url = URL.createObjectURL(arquivo);
      link.href = url;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
      abrir(false);
    } catch {
      if (!controlador.signal.aborted) avisar(true);
    } finally {
      pendente.current = null;
      preparar(false);
    }
  }

  return (
    <div className={estilos.exportar}>
      <button
        type="button"
        className={estilos.principal}
        aria-expanded={aberto}
        aria-controls={menu}
        disabled={ocupado || desativado}
        onClick={() => {
          abrir(!aberto);
          avisar(false);
        }}
      >
        {historico ? "Exportar histórico" : "Exportar"}{" "}
        <span aria-hidden="true">{aberto ? "−" : "↓"}</span>
      </button>
      {desativado && <small>Clique em Buscar para atualizar a lista.</small>}
      <div id={menu} hidden={!aberto || desativado}>
        <p>
          {historico
            ? "O arquivo inclui todas as páginas deste histórico."
            : total === 1
              ? "O arquivo inclui o resultado da sua busca."
              : `O arquivo inclui os ${total} resultados de todas as páginas.`}
        </p>
        <div className={estilos.formatos}>
          {formatos.map((opcao) => (
            <button
              key={opcao[0]}
              type="button"
              disabled={ocupado || desativado}
              onClick={() => void baixar(opcao)}
            >
              <strong>{opcao[0].toUpperCase()}</strong> <span>{opcao[1]}</span>
            </button>
          ))}
        </div>
        <small>
          O arquivo contém dados de clientes. Compartilhe só com a equipe
          autorizada.
        </small>
        {ocupado && <p role="status">Preparando o arquivo…</p>}
        {erro && (
          <p role="alert">
            Não foi possível baixar o arquivo. Atualize os dados e tente
            novamente.
          </p>
        )}
      </div>
    </div>
  );
}
