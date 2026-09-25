/** Formata números brasileiros completos; a validação continua no servidor. */
export function formatarTelefone(telefone: string): string {
  const texto = telefone.trim();
  if (!/^\+?[\d\s().-]+$/.test(texto)) return telefone;
  const digitos = texto.replace(/\D/g, "");
  const temCodigoBrasil = digitos.startsWith("55") && [12, 13].includes(digitos.length);
  if (texto.startsWith("+") && !temCodigoBrasil) return telefone;
  const nacional = temCodigoBrasil ? digitos.slice(2) : digitos;
  if (![10, 11].includes(nacional.length)) return telefone;
  return `+55 ${nacional.slice(0, 2)} ${nacional.slice(2)}`;
}
