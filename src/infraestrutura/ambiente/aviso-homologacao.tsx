export function AvisoHomologacao({ ambiente }: { ambiente?: string }) {
  if (ambiente !== "homologacao") return null;

  return (
    <aside
      role="note"
      className="border-b border-current bg-amber-100 px-4 py-2 text-center text-sm text-stone-950"
    >
      Ambiente de testes — pedidos simulados, sem cobrança ou entrega.
    </aside>
  );
}
