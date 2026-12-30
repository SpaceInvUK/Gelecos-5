// Perfil e prêmios: usado pela tela E pelo servidor (que confere o que cada um pode usar).

/**
 * Fundos do perfil: o mesmo desenho aparece atrás dos gelecos da pessoa na partida. Sem preço = de todo mundo.
 * Os comprados são figuras em img/fundos/, feitas por tools/gerar-fundos.py.
 */
export const WALLS = [
  { id: "liso", name: { pt: "Liso", it: "Liscio", en: "Plain", es: "Liso" } },
  { id: "bolinhas", name: { pt: "Bolinhas", it: "Pois", en: "Polka dots", es: "Lunares" } },
  { id: "listras", name: { pt: "Listras", it: "Righe", en: "Stripes", es: "Rayas" } },
  { id: "nuvens", name: { pt: "Nuvens", it: "Nuvole", en: "Clouds", es: "Nubes" } },
  { id: "estrelas", name: { pt: "Estrelas", it: "Stelle", en: "Stars", es: "Estrellas" } },
  { id: "ondas", name: { pt: "Ondas", it: "Onde", en: "Waves", es: "Olas" } },
  { id: "folhas", name: { pt: "Folhas", it: "Foglie", en: "Leaves", es: "Hojas" } },
  { id: "xadrez", name: { pt: "Xadrez", it: "Scacchi", en: "Checks", es: "Cuadros" } },
  { id: "respingos", price: 8, name: { pt: "Chuva de tinta", it: "Pioggia di vernice", en: "Paint party", es: "Lluvia de pintura" } },
  { id: "gibi", price: 10, name: { pt: "Explosão de gibi", it: "Esplosione da fumetto", en: "Comic boom", es: "Explosión de cómic" } },
  { id: "grafite", price: 12, name: { pt: "Muro grafitado", it: "Muro di graffiti", en: "Graffiti wall", es: "Muro de grafitis" } },
  { id: "noite", price: 15, name: { pt: "Spray na madrugada", it: "Spray di notte", en: "Midnight spray", es: "Spray de medianoche" } },
  { id: "neon", price: 15, name: { pt: "Neon", it: "Neon", en: "Neon", es: "Neón" } },
  { id: "glitter", price: 14, bling: true, name: { pt: "Glitter rosa", it: "Glitter rosa", en: "Pink glitter", es: "Purpurina rosa" } },
  { id: "holo", price: 18, bling: true, name: { pt: "Holográfico", it: "Olografico", en: "Holographic", es: "Holográfico" } },
  { id: "disco", price: 20, bling: true, name: { pt: "Globo de discoteca", it: "Palla da discoteca", en: "Disco ball", es: "Bola de discoteca" } },
  { id: "diamantes", price: 25, bling: true, name: { pt: "Diamantes", it: "Diamanti", en: "Diamonds", es: "Diamantes" } },
  { id: "ouro", price: 30, bling: true, name: { pt: "Ouro puro", it: "Oro puro", en: "Pure gold", es: "Oro puro" } },
];

/** Lugares do corpo, na ordem em que são desenhados. Um acessório por lugar em cada cor. */
export const SLOTS = ["pes", "pescoco", "rosto", "cabeca"];

// Moedas: 1 por jogar até o fim. Quem vence ganha mais 1; quem se classifica, mais 1 por pessoa que ficou abaixo. Bots não contam.
export const PLAY_COIN = 1, WIN_COIN = 1, BEAT_COIN = 1;
/** Prêmio de uma colocação, sem a moeda de participação. `humans`: pessoas no começo; `above`: pessoas nesta colocação ou acima, com a própria. */
export const earned = (place, humans, above) => (humans < 2 ? { win: 0, beat: 0 } : { win: place === 1 ? WIN_COIN : 0, beat: (humans - above) * BEAT_COIN });

const INK = "#2a1c4a", LINE = `stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
const both = (fn) => fn(-1) + fn(1);
// De costas, o meio do corpo é do número e dos pontinhos: só as pontas aparecem.
const ends = (color) => `<path d="M13 87Q18 91 25 92M87 87Q82 91 75 92" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M13 87Q18 91 25 92M87 87Q82 91 75 92" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
const heart = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 11C-19 -1 -11 -14 0 -6C11 -14 19 -1 0 11z"/>`;

/**
 * Acessórios da loja. Para criar outro, basta acrescentar aqui; para mudar um preço, mude `price`.
 *   id: único e definitivo · c: cor do geleco que usa (0 verde, 1 rosa, 2 azul, 3 vermelho, 4 laranja)
 *   slot: um dos SLOTS · price: moedas · name: nos quatro idiomas
 *   art(back): SVG na caixa 100 x 114 do geleco (pés em y=104, topo da cabeça em y=22, centro x=50).
 * De costas o número ocupa de y=46 a y=99, e os itens de rosto encolhem sozinhos junto com os olhos.
 * Os olhos são desenhados depois de tudo, menos dos óculos: por isso toda lente precisa ser transparente.
 */
export const ITEMS = [
  { id: "festa", c: 0, slot: "cabeca", price: 3, name: { pt: "chapéu de festa", it: "cappellino da festa", en: "party hat", es: "gorro de fiesta" },
    art: () => `<g ${LINE}><path d="M33 27L50 -8L67 27Q50 34 33 27z" fill="#ff5fa8"/><path d="M40 13L58 9L62 17L37 21z" fill="#ffd84d" stroke="none"/><circle cx="50" cy="-9" r="6" fill="#ffd84d"/></g>` },
  { id: "laco", c: 1, slot: "cabeca", price: 4, name: { pt: "laço gigante", it: "fiocco gigante", en: "giant bow", es: "lazo gigante" },
    art: () => `<g ${LINE} fill="#8f5bff"><path d="M50 20C38 4 26 6 27 20C27 33 39 34 50 22z"/><path d="M50 20C62 4 74 6 73 20C73 33 61 34 50 22z"/><circle cx="50" cy="21" r="6.5" fill="#b592ff"/></g>` },
  { id: "cartola", c: 3, slot: "cabeca", price: 8, name: { pt: "cartola", it: "cilindro", en: "top hat", es: "sombrero de copa" },
    art: () => `<g ${LINE}><path d="M36 22L34 -9Q50 -14 66 -9L64 22z" fill="#3b3154"/><path d="M35.2 7Q50 12 64.8 7L64.3 16Q50 21 35.7 16z" fill="#ffd84d"/><ellipse cx="50" cy="23" rx="25" ry="5" fill="#3b3154"/></g>` },
  { id: "gorro", c: 2, slot: "cabeca", price: 5, name: { pt: "gorro de pompom", it: "berretto col pompon", en: "bobble hat", es: "gorro con pompón" },
    art: () => `<g ${LINE}><path d="M29 33Q30 5 50 4Q70 5 71 33z" fill="#ff7a59"/><path d="M40 8Q37 20 38 30M60 8Q63 20 62 30M50 6V30" fill="none" stroke="#fff" stroke-width="3"/><rect x="25" y="27" width="50" height="11" rx="5.5" fill="#fff3da"/><circle cx="50" cy="1" r="8" fill="#fff3da"/></g>` },
  { id: "fones", c: 4, slot: "cabeca", price: 10, name: { pt: "fones de DJ", it: "cuffie da DJ", en: "DJ headphones", es: "auriculares de DJ" },
    art: () => `<g ${LINE}><path d="M13 52C8 6 92 6 87 52" fill="none" stroke-width="8"/><path d="M13 52C8 6 92 6 87 52" fill="none" stroke="#5de0c8" stroke-width="4"/><rect x="5" y="44" width="14" height="25" rx="7" fill="#5b36c9"/><rect x="81" y="44" width="14" height="25" rx="7" fill="#5b36c9"/></g>` },
  { id: "monoculo", c: 0, slot: "rosto", price: 8, name: { pt: "monóculo", it: "monocolo", en: "monocle", es: "monóculo" },
    art: () => `<g fill="none"><circle cx="50" cy="53" r="18.5" stroke="${INK}" stroke-width="7"/><circle cx="50" cy="53" r="18.5" stroke="#ffc931" stroke-width="3.6"/><path d="M66 63Q80 70 80 88" stroke="#d99a00" stroke-width="2.4" stroke-dasharray="1 4" stroke-linecap="round"/></g>` },
  { id: "coracao", c: 1, slot: "rosto", price: 6, name: { pt: "óculos de coração", it: "occhiali a cuore", en: "heart glasses", es: "gafas de corazón" },
    art: () => `<g fill="#ff2f7d66" stroke="#d3125c" stroke-width="2.6">${heart(35, 55, 1.18)}${heart(65, 55, 1.18)}<path d="M47 51Q50 48 53 51" fill="none" stroke-width="4"/></g>` },
  { id: "escuros", c: 3, slot: "rosto", price: 12, name: { pt: "óculos escuros", it: "occhiali da sole", en: "sunglasses", es: "gafas de sol" },
    art: () => `<g ${LINE}><path d="M10 47H17M83 47H90M47 47H53" stroke-width="5"/><path d="M17 42H48L46 66Q34 74 22 66z" fill="#4a2f9a4d" stroke-width="4.5"/><path d="M52 42H83L78 66Q66 74 54 66z" fill="#4a2f9a4d" stroke-width="4.5"/><path d="M23 47L29 47M58 47L64 47" stroke="#fff" stroke-width="3"/></g>` },
  { id: "mergulho", c: 2, slot: "rosto", price: 10, name: { pt: "máscara de mergulho", it: "maschera da sub", en: "diving mask", es: "máscara de buceo" },
    art: () => `<g ${LINE}><path d="M11 52H17M81 52H89" stroke-width="6"/><rect x="18" y="35" width="62" height="36" rx="17" fill="#9ff0ff66" stroke="${INK}" stroke-width="7"/><rect x="18" y="35" width="62" height="36" rx="17" fill="none" stroke="#ffd22e" stroke-width="3.6"/><path d="M90 74V24Q90 17 96 17" fill="none" stroke-width="8"/><path d="M90 74V24Q90 17 96 17" fill="none" stroke="#ff6a3d" stroke-width="4"/></g>` },
  { id: "triplo", c: 4, slot: "rosto", price: 6, name: { pt: "óculos de três lentes", it: "occhiali a tre lenti", en: "triple glasses", es: "gafas de tres lentes" },
    art: () => `<g fill="#6effd844" stroke="#2456d6" stroke-width="3.4"><circle cx="30" cy="56" r="10.5"/><circle cx="70" cy="56" r="10.5"/><circle cx="50" cy="51" r="12"/></g>` },
  { id: "borboleta", c: 0, slot: "pescoco", price: 4, name: { pt: "gravata-borboleta", it: "papillon", en: "bow tie", es: "pajarita" },
    art: (back) => (back ? ends("#ff5a4f") : `<g ${LINE} fill="#ff5a4f"><path d="M50 91L31 83V100z"/><path d="M50 91L69 83V100z"/><circle cx="50" cy="91" r="5" fill="#ffd84d"/></g>`) },
  { id: "perolas", c: 1, slot: "pescoco", price: 8, name: { pt: "colar de pérolas", it: "collana di perle", en: "pearl necklace", es: "collar de perlas" },
    art: (back) => (back ? ends("#fff") : `<g stroke="${INK}" stroke-width="1.6" fill="#fff">${Array.from({ length: 11 }, (_, i) => { const t = i / 5 - 1; return `<circle cx="${50 + t * 35}" cy="${93 - t * t * 7}" r="4.6"/>`; }).join("")}</g>`) },
  { id: "corrente", c: 3, slot: "pescoco", price: 12, name: { pt: "correntinha de ouro", it: "catenina d’oro", en: "gold chain", es: "cadena de oro" },
    art: (back) => (back ? ends("#ffc931") : `<path d="M14 85Q50 100 86 85" fill="none" stroke="${INK}" stroke-width="7.5"/><path d="M14 85Q50 100 86 85" fill="none" stroke="#ffc931" stroke-width="4" stroke-dasharray="5 2"/><path ${LINE} fill="#ffc931" d="M50 87l3.4 6.4 7.2 1-5.2 5 1.2 7.1-6.6-3.4-6.6 3.4 1.2-7.1-5.2-5 7.2-1z"/>`) },
  { id: "cachecol", c: 2, slot: "pescoco", price: 6, name: { pt: "cachecol listrado", it: "sciarpa a righe", en: "stripy scarf", es: "bufanda de rayas" },
    art: (back) => (back ? ends("#ff5a7a") : `<g ${LINE}><path d="M62 89L76 91L78 110L64 110z" fill="#ff5a7a"/><path d="M12 83Q50 96 88 83L87 93Q50 105 13 93z" fill="#ff5a7a"/><path d="M27 88V97M42 91V100M58 91V100M73 88V97" stroke="#fff" stroke-width="4"/></g>`) },
  { id: "medalha", c: 4, slot: "pescoco", price: 14, name: { pt: "medalha de campeão", it: "medaglia da campione", en: "champion medal", es: "medalla de campeón" },
    art: (back) => (back ? ends("#2f7bff") : `<path d="M22 86L50 97L78 86" fill="none" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M22 86L50 97L78 86" fill="none" stroke="#2f7bff" stroke-width="4.4"/><circle ${LINE} cx="50" cy="99" r="9.5" fill="#ffc931"/><path d="M47.5 96.5L50.5 94V104" fill="none" stroke="#9a6200" stroke-width="2.6"/>`) },
  { id: "tenis", c: 0, slot: "pes", price: 6, name: { pt: "tênis de corrida", it: "scarpe da corsa", en: "running shoes", es: "zapatillas de correr" },
    art: () => both((k) => `<g ${LINE} transform="translate(${50 + k * 19} 103) scale(${k} 1)"><path d="M-10 6V-5Q-4 -8 1 -4L13 0Q17 2 16 6z" fill="#ff5a4f"/><path d="M-10 7H16" stroke="#fff" stroke-width="4"/></g>`) },
  { id: "pantufas", c: 1, slot: "pes", price: 8, name: { pt: "pantufas de coelho", it: "pantofole a coniglio", en: "bunny slippers", es: "pantuflas de conejo" },
    art: () => both((k) => `<g ${LINE} fill="#fff" transform="translate(${50 + k * 20} 104)"><ellipse cx="-5" cy="-9" rx="3" ry="7"/><ellipse cx="5" cy="-9" rx="3" ry="7"/><ellipse cx="0" cy="1" rx="13" ry="7.5"/><circle cx="-4" cy="0" r="1.2" fill="${INK}"/><circle cx="4" cy="0" r="1.2" fill="${INK}"/></g>`) },
  { id: "botas", c: 3, slot: "pes", price: 10, name: { pt: "botas de cowboy", it: "stivali da cowboy", en: "cowboy boots", es: "botas de vaquero" },
    art: () => both((k) => `<g ${LINE} transform="translate(${50 + k * 20} 102) scale(${k} 1)"><path d="M-9 8V-9H5V-1L16 3Q18 8 16 8z" fill="#a5622b"/><path d="M-6 -4L1 -4" stroke="#ffd84d" stroke-width="3"/></g>`) },
  { id: "patos", c: 2, slot: "pes", price: 8, name: { pt: "pés de pato", it: "pinne", en: "flippers", es: "aletas" },
    art: () => both((k) => `<path ${LINE} fill="#ffd22e" transform="translate(${50 + k * 20} 102) scale(${k} 1)" d="M-8 -2Q0 -7 6 -2L22 6Q10 11 -7 8z"/>`) },
  { id: "skate", c: 4, slot: "pes", price: 18, name: { pt: "skate", it: "skateboard", en: "skateboard", es: "monopatín" },
    art: () => `<g ${LINE}><circle cx="27" cy="112" r="5" fill="#ff5fa8"/><circle cx="73" cy="112" r="5" fill="#ff5fa8"/><path d="M6 99Q12 106 20 106H80Q88 106 94 99" fill="none" stroke-width="8.5"/><path d="M6 99Q12 106 20 106H80Q88 106 94 99" fill="none" stroke="#5de0c8" stroke-width="4.4"/></g>` },
];

/** Tudo o que se compra, pelo nome único. */
export const GOODS = new Map([...ITEMS, ...WALLS.filter((w) => w.price)].map((g) => [g.id, g]));

const choice = (v, list, fallback) => (list.includes(v) ? v : fallback);

/** Aceita só escolhas válidas e o que a pessoa comprou: um acessório por lugar do corpo em cada cor. */
export function cleanLook(raw, owned = []) {
  const look = raw && typeof raw === "object" ? raw : {}, wanted = Array.isArray(look.gear) ? look.gear : [], taken = new Set();
  const gear = ITEMS.filter((item) => {
    const place = `${item.c}${item.slot}`;
    if (!wanted.includes(item.id) || !owned.includes(item.id) || taken.has(place)) return false;
    taken.add(place);
    return true;
  }).map((item) => item.id);
  return {
    avatar: choice(look.avatar, [0, 1, 2, 3, 4], 0),
    wall: choice(look.wall, WALLS.filter((w) => !w.price || owned.includes(w.id)).map((w) => w.id), WALLS[0].id),
    rookie: look.rookie === true,
    gear,
  };
}
