export function consumirCodigoCliente() {
  const { hash, pathname, search } = window.location;
  const codigo = new URLSearchParams(hash.slice(1)).get("cliente");
  // O fragmento não chega ao servidor. Também não deve permanecer no histórico.
  if (codigo !== null) window.history.replaceState(window.history.state, "", pathname + search);
  return codigo;
}
