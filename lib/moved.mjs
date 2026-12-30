// O app Android e a mudança de endereço do servidor.
/** Identificação do app na loja: não muda nunca depois de publicado. */
export const PACKAGE = "com.geleco5.app";
/** Impressões digitais (públicas) das chaves que assinam o app; a da Google Play entra em ANDROID_SHA256, separada por vírgula. */
const PRINTS = ["D3:C4:1A:7A:DA:CF:7E:C9:05:77:24:EE:76:24:52:67:24:2D:39:0C:97:2F:A8:45:46:B6:4C:46:97:10:C6:39"];

export const assetLinks = (extra = process.env.ANDROID_SHA256 ?? "") => {
  const prints = [...PRINTS, ...extra.split(",").map((k) => k.trim().toUpperCase())].filter((k) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(k));
  return prints.length ? [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: PACKAGE, sha256_cert_fingerprints: prints } }] : [];
};

/**
 * Mudança de casa: com MUDOU_PARA=https://endereco-novo no servidor antigo, toda página dele leva ao novo,
 * com o código da sala junto. O app e os links antigos continuam funcionando sem atualizar nada.
 */
export function movedTo(url, target = process.env.MUDOU_PARA) {
  if (!target) return null;
  const base = new URL(target);
  if (base.protocol !== "https:") return null;
  const from = new URL(url, "https://x");
  return `${base.origin}${from.pathname}${from.search}`;
}
