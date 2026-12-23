import { prepararCsrfCliente } from "@/dominios/clientes/api-cliente";
import { clienteApi } from "@/infraestrutura/api/cliente-api";
import { lerCookie } from "@/infraestrutura/api/cookie";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";

export const rota = "/api/unidades/bh/marketing/visitas/";

type Evento = {
  tipo: string;
  codigo: string;
  produto_id?: number;
  tempo_ms?: number;
  quantidade?: number;
};

// Só os controles identificados explicitamente. Nunca lemos texto da página,
// valores de formulários, URLs, observações ou a chave da linha da sacola.
const semProduto = new Set([
  "abrir_sacola",
  "voltar",
  "finalizar",
  "ofertas",
  "repetir",
]);
const comProduto = new Set([
  "abrir_produto",
  "ampliar_foto",
  "fechar_foto",
  "adicional",
  "quantidade",
  "incluir",
  "aumentar",
  "diminuir",
  "remover",
  "editar",
  "salvar",
  "cancelar_edicao",
  "sugestao",
]);

async function enviar(eventos: Evento[]) {
  if (!lerCookie("csrftoken")) await prepararCsrfCliente();
  await clienteApi.solicitar(rota, {
    metodo: "POST",
    corpo: { eventos },
    manterAoSair: true,
  });
}

function totais(linhas: LinhaCarrinho[]) {
  const itens = new Map<number, number>();
  for (const { produto_id, quantidade } of linhas) {
    itens.set(produto_id, (itens.get(produto_id) ?? 0) + quantidade);
  }
  return itens;
}

export function acompanharVisita(produto?: number) {
  if (typeof globalThis.crypto?.randomUUID !== "function") return;
  const visita = produto
    ? { tipo: "visita", codigo: crypto.randomUUID(), produto_id: produto }
    : null;
  let pendentes: Evento[] = [];
  let anterior: Map<number, number> | undefined;
  let espera: number | undefined;
  let inicio: number | undefined;
  let tempo = 0;
  let ultimoTempo = -1;
  let ativo = true;

  function descarregar() {
    window.clearTimeout(espera);
    espera = undefined;
    if (!ativo || !pendentes.length) return;
    const lote = pendentes;
    pendentes = [];
    // Falhas de estatística nunca devem bloquear um pedido.
    void enviar(lote).catch(() => {});
  }

  function registrar(evento: Evento) {
    if (!ativo) return;
    pendentes.push(evento);
    if (pendentes.length >= 20) descarregar();
    else espera ??= window.setTimeout(descarregar, 900);
  }

  function clique(evento: MouseEvent) {
    if (
      !(evento.target instanceof Element) ||
      document.visibilityState !== "visible"
    )
      return;
    const controle = evento.target.closest<HTMLElement>("[data-acao-visita]");
    const tipo = controle?.dataset.acaoVisita;
    if (!controle || !tipo || controle.matches(":disabled")) return;
    if (semProduto.has(tipo)) {
      registrar({ tipo, codigo: crypto.randomUUID() });
    } else if (comProduto.has(tipo)) {
      const grupo = controle.closest<HTMLElement>("[data-produto-visita]");
      const id = Number(grupo?.dataset.produtoVisita ?? produto);
      if (Number.isSafeInteger(id) && id > 0)
        registrar({ tipo, codigo: crypto.randomUUID(), produto_id: id });
    }
  }

  function atualizarSacola(linhas: LinhaCarrinho[]) {
    const atual = totais(linhas);
    if (anterior) {
      for (const produto_id of new Set([...anterior.keys(), ...atual.keys()])) {
        const diferenca =
          (atual.get(produto_id) ?? 0) - (anterior.get(produto_id) ?? 0);
        if (diferenca)
          registrar({
            tipo: diferenca > 0 ? "adicionar" : "retirar",
            produto_id,
            quantidade: Math.abs(diferenca),
            codigo: crypto.randomUUID(),
          });
      }
    }
    anterior = atual;
  }

  // O relógio é monotônico. Enviamos o total da mesma visita, nunca parcelas
  // que se somariam duas vezes quando o navegador dispara eventos de saída.
  function iniciar() {
    if (
      visita &&
      inicio === undefined &&
      document.visibilityState === "visible"
    ) {
      inicio = performance.now();
      if (ultimoTempo < 0) {
        ultimoTempo = 0;
        registrar(visita);
        descarregar();
      }
    }
  }
  function medir() {
    if (visita && inicio !== undefined) {
      const agora = performance.now();
      tempo += Math.max(0, agora - inicio);
      inicio = agora;
      const tempo_ms = Math.min(86400000, Math.round(tempo));
      if (tempo_ms > ultimoTempo) {
        ultimoTempo = tempo_ms;
        registrar({ ...visita, tempo_ms });
      }
    }
    descarregar();
  }
  function pausar() {
    medir();
    inicio = undefined;
  }
  function visibilidade() {
    if (document.visibilityState === "visible") iniciar();
    else pausar();
  }
  iniciar();
  const relogio = visita ? window.setInterval(medir, 30000) : undefined;
  document.addEventListener("visibilitychange", visibilidade);
  document.addEventListener("click", clique, true);
  window.addEventListener("pagehide", pausar);
  window.addEventListener("pageshow", iniciar);

  function encerrar(descartar = false) {
    if (!ativo) return;
    if (!descartar) pausar();
    ativo = false;
    pendentes = [];
    window.clearInterval(relogio);
    window.clearTimeout(espera);
    document.removeEventListener("visibilitychange", visibilidade);
    document.removeEventListener("click", clique, true);
    window.removeEventListener("pagehide", pausar);
    window.removeEventListener("pageshow", iniciar);
  }
  return { atualizarSacola, encerrar };
}
