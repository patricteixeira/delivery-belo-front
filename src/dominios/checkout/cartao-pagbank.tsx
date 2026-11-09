import Script from "next/script";

type CamposCartao = {
  publicKey: string;
  holder: string;
  number: string;
  expMonth: string;
  expYear: string;
  securityCode: string;
};

type SdkPagBank = {
  encryptCard: (campos: CamposCartao) => { encryptedCard?: string; hasErrors?: boolean };
};

export function criptografarCartao(formulario: HTMLFormElement, chave: string) {
  const sdk = (window as Window & { PagSeguro?: SdkPagBank }).PagSeguro;
  if (!sdk || !chave) throw new Error("O pagamento com cartão está indisponível. Aguarde ou selecione Pix.");
  const campos = formulario.querySelectorAll<HTMLInputElement>("input[data-cartao-pagbank]");
  const [titular = "", numero = "", validade = "", seguranca = ""] = Array.from(campos, (campo) => campo.value.trim());
  const [mes = "", ano = ""] = validade.split("/");
  if (!titular || !numero || !mes || !ano || !seguranca) throw new Error("Confira os dados do cartão.");
  const resultado = sdk.encryptCard({
    publicKey: chave,
    holder: titular,
    number: numero.replace(/\s/g, ""),
    expMonth: mes,
    expYear: ano,
    securityCode: seguranca,
  });
  if (resultado.hasErrors || !resultado.encryptedCard) throw new Error("Confira os dados do cartão.");
  campos.forEach((campo) => { campo.value = ""; });
  return resultado.encryptedCard;
}

export function CamposCartaoPagBank({ repetir }: { repetir: boolean }) {
  return <>
    <Script src="https://assets.pagseguro.com.br/checkout-sdk-js/rc/dist/browser/pagseguro.min.js" />
    <label>Nome no cartão<input data-cartao-pagbank autoComplete="cc-name" maxLength={120} required={!repetir} /></label>
    <label>Número do cartão<input data-cartao-pagbank autoComplete="cc-number" inputMode="numeric" maxLength={23} required={!repetir} /></label>
    <label>Validade (MM/AAAA)<input data-cartao-pagbank autoComplete="cc-exp" inputMode="text" placeholder="MM/AAAA"
      pattern="[0-9]{2}/[0-9]{4}" maxLength={7} required={!repetir} /></label>
    <label>Código de segurança<input data-cartao-pagbank type="password" autoComplete="cc-csc" inputMode="numeric"
      pattern="[0-9]{3,4}" maxLength={4} required={!repetir} /></label>
  </>;
}
