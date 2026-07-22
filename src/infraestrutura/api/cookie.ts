export function lerCookie(
  nome: string,
  cookies: string = typeof document === "undefined" ? "" : document.cookie,
): string | null {
  const prefixo = `${encodeURIComponent(nome)}=`;
  const cookie = cookies
    .split(";")
    .map((parte) => parte.trim())
    .find((parte) => parte.startsWith(prefixo));

  if (!cookie) {
    return null;
  }

  const valor = cookie.slice(prefixo.length);

  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}
