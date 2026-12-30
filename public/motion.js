// Conforto: menos movimento e vibração, à escolha da pessoa nas Configurações.
const has = (key) => { try { return localStorage.getItem(`gelecos:${key}`) === "true"; } catch { return false; } };
const media = matchMedia("(prefers-reduced-motion: reduce)"), root = document.documentElement;
root.classList.toggle("calm", has("calmo"));
let still = has("semvibrar");
/** `matches` vale para o pedido do aparelho e para o do jogo. */
export const calm = { get matches() { return media.matches || root.classList.contains("calm"); } };
export const setCalm = (on) => root.classList.toggle("calm", on);
export const setBuzz = (on) => { still = !on; };
export const buzz = (ms) => { if (!still) navigator.vibrate?.(ms); };
