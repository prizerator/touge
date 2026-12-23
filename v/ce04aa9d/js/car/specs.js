// Описания машин и опции гаража. Метры; нос в -Z, право +X.
export const PAINTS = [
  { id: 'white', name: 'Fresh Snow', hex: '#f4f3ee' }, { id: 'black', name: 'Midnight Ink', hex: '#23242c' },
  { id: 'red', name: 'Torii Red', hex: '#e0252f' }, { id: 'orange', name: 'Persimmon', hex: '#ff7a1c' },
  { id: 'yellow', name: 'Yuzu Pop', hex: '#ffd021' }, { id: 'lime', name: 'Wasabi', hex: '#93d62b' },
  { id: 'teal', name: 'Lagoon', hex: '#19b8ad' }, { id: 'sky', name: 'Summer Sky', hex: '#4bb2f5' },
  { id: 'blue', name: 'Rally Blue', hex: '#2350d8' }, { id: 'violet', name: 'Violet Hour', hex: '#6a35c9' },
  { id: 'pink', name: 'Sakura', hex: '#ff7fb2' }, { id: 'silver', name: 'Katana', hex: '#aab4c2' },
];
export const RIMS = { silver: '#d5dbe3', gold: '#d9a53a', white: '#f2f2ee', black: '#33353d', bronze: '#9a6238', red: '#d62b34', cyan: '#35c4dc' };
export const NEONS = { none: null, blue: '#1f6bff', pink: '#ff2f9e', green: '#2dff6e', violet: '#8f35ff', amber: '#ff8f14' };
export const LIGHT_HEX = { warm: '#ffe0a0', white: '#f6f8ff', yellow: '#ffcf1f', ice: '#8fd4ff', violet: '#b385ff' };
export const FLAME_HEX = { orange: '#ff6a12', blue: '#1c6cff', pink: '#ff2f9a', green: '#22e85a' };
const o = (key, label, pairs) => ({ key, label, values: pairs.map(([id, name]) => ({ id, name })) });
export const OPTIONS = [
  o('accent', 'Second Color', PAINTS.map(p => [p.id, p.name])),
  o('livery', 'Livery', [['none', 'Clean'], ['panda', 'Panda'], ['stripes', 'Stripes'], ['bolts', 'Thunder'], ['petals', 'Petals'], ['kanji', 'Kanji']]),
  o('kit', 'Body Kit', [['stock', 'Stock'], ['aero', 'Street Aero'], ['wide', 'Widebody']]),
  o('wing', 'Rear Wing', [['none', 'None'], ['duck', 'Ducktail'], ['gt', 'GT Wing'], ['high', 'Sky High']]),
  o('wheel', 'Wheels', [['eight', 'Eight Spoke'], ['mesh', 'Mesh'], ['star', 'Star Five'], ['six', 'Twin Six']]),
  o('rim', 'Rim Color', [['silver', 'Silver'], ['gold', 'Gold'], ['white', 'White'], ['black', 'Black'], ['bronze', 'Bronze'], ['red', 'Red'], ['cyan', 'Cyan']]),
  o('lights', 'Headlights', [['warm', 'Warm'], ['white', 'White'], ['yellow', 'Yellow JDM'], ['ice', 'Ice Blue'], ['violet', 'Violet']]),
  o('neon', 'Underglow', [['none', 'Off'], ['blue', 'Blue'], ['pink', 'Pink'], ['green', 'Green'], ['violet', 'Violet'], ['amber', 'Amber']]),
  o('neonfx', 'Glow Mode', [['steady', 'Steady'], ['pulse', 'Pulse'], ['rainbow', 'Rainbow']]),
  o('flame', 'Exhaust Flame', [['orange', 'Orange'], ['blue', 'Blue'], ['pink', 'Pink'], ['green', 'Green']]),
  o('tint', 'Window tint', [['clear', 'Clear'], ['smoke', 'Smoke'], ['black', 'Limo black'], ['blue', 'Blue'], ['violet', 'Violet'], ['pink', 'Pink'], ['amber', 'Amber'], ['cham', 'Chameleon']]),
  o('cabin', 'Cabin style', [['stock', 'Standard'], ['race', 'Racing'], ['fur', 'Pink fur'], ['leo', 'Leopard'], ['vip', 'Royal'], ['rug', 'Persian rug'], ['tatami', 'Tea house'], ['cyber', 'Neon night']]),
  o('lever', 'Handbrake', [['stock', 'Standard'], ['crab', 'Crab in resin'], ['rose', 'Rose in resin'], ['hydro', 'Drift stick'], ['katana', 'Katana'], ['skull', 'Skull'], ['daruma', 'Daruma'], ['neko', 'Lucky cat'], ['piston', 'Piston'], ['eight', 'Eight ball']]),
];
// цвет стекла и плотность; у «хамелеона» цвет считает шейдер
export const TINTS = { clear: ['#8fb4c8', .1], smoke: ['#1a1c28', .5], black: ['#07070c', .86], blue: ['#1440d8', .5], violet: ['#6a1ee0', .5], pink: ['#ff3f9e', .42], amber: ['#ff8a12', .45], cham: ['#ffffff', .58] };
export const CARS = [
  { id: 'hachi', name: 'Hachi 86', desc: 'Pop-up eyes, tiny engine, huge heart. Slides like butter.', stats: { power: 2, grip: 3, weight: 1, drift: 5 } },
  { id: 'kaze', name: 'Kaze GT', desc: 'Long-nose night cruiser. Born for fast sweepers.', stats: { power: 5, grip: 4, weight: 4, drift: 3 } },
  { id: 'rei', name: 'Rei Spider', desc: 'Low, sharp, glued to the road. Eats hairpins.', stats: { power: 4, grip: 5, weight: 2, drift: 3 } },
  { id: 'oni', name: 'Oni Sedan', desc: 'Four doors, one bad attitude. Holds endless angle.', stats: { power: 4, grip: 3, weight: 3, drift: 4 } },
  { id: 'mame', name: 'Mame Kei', desc: 'Pocket rocket. Looks cute, bites hard.', stats: { power: 1, grip: 5, weight: 1, drift: 4 } },
  { id: 'kuma', name: 'Kuma V8', desc: 'Wide-hipped mountain bear. All torque, no manners.', stats: { power: 5, grip: 2, weight: 5, drift: 4 } },
];
export const DEFAULT_CFG = { type: 'hachi', paint: 'white', accent: 'black', wheel: 'eight', rim: 'silver', wing: 'none', kit: 'stock', livery: 'panda', neon: 'none', neonfx: 'steady', lights: 'warm', flame: 'orange', tint: 'clear', cabin: 'stock', lever: 'stock' };

export const SPECS = {
  hachi: {
    L: 4.2, W: .83, H: 1.33, zF: -1.28, zR: 1.17, n: 7, m: 15, rr: .042, crown: .035, lean: .16, leanR: .1,
    top: [[-2.1, .665], [-1.85, .7], [-1.28, .765], [-.72, .82], [0, .845], [1.2, .87], [1.9, .885], [2.1, .87]],
    gh: { z1: -.74, z2: -.12, z3: .56, z4: 1.86, wb: .73, wr: .565, n: 8, m: 10, rake: .04, side: [-.88, .02, .09, .52], rx: .84, tR: .9 },
    doors: [[-.66, .5]], bumpF: { y0: .19, y1: .49, off: .035, black: 1 }, bumpR: { y0: .22, y1: .53, off: .035, black: 1 },
    head: { type: 'pop' }, tail: { type: 'bar' }, ridge: .012, plateLow: 1, mould: 1,
  },
  kaze: {
    L: 4.55, W: .905, H: 1.29, zF: -1.38, zR: 1.2, n: 5.5, m: 11, rr: .06, crown: .05, lean: .2, leanR: .14,
    top: [[-2.275, .63], [-2, .675], [-1.38, .765], [-.65, .815], [.2, .835], [1.2, .875], [1.9, .885], [2.275, .845]],
    gh: { z1: -.54, z2: .2, z3: .78, z4: 1.68, wb: .775, wr: .58, n: 6, m: 8, rake: .06, side: [-.88, .1, .15, .5], rx: .82, tR: .9 },
    doors: [[-.42, .8]], bumpF: { y0: .17, y1: .5, off: .014 }, bumpR: { y0: .21, y1: .55, off: .014 },
    head: { type: 'slim' }, tail: { type: 'wide' }, ridge: .014, hip: .02, twinPipe: 1,
  },
  rei: {
    L: 4.28, W: .87, H: 1.2, zF: -1.25, zR: 1.2, n: 3.8, m: 7, rr: .085, crown: .045, lean: .5, leanR: .2,
    top: [[-2.14, .52], [-1.85, .6], [-1.3, .735], [-.95, .735], [-.55, .755], [.2, .77], [1.1, .845], [1.7, .845], [2.14, .79]],
    gh: { z1: -.7, z2: .06, z3: .5, z4: 1.32, wb: .71, wr: .52, n: 5, m: 6, rake: .1, side: [-.87, .22, .27, .55], rx: .78, tR: .9 },
    doors: [[-.5, .62]], bumpF: { y0: .16, y1: .42, off: .01 }, bumpR: { y0: .22, y1: .5, off: .012 },
    head: { type: 'slant' }, tail: { type: 'round' }, ridge: .006, hip: .025, blackRoof: 1,
  },
  oni: {
    L: 4.46, W: .85, H: 1.38, zF: -1.36, zR: 1.29, n: 11, m: 26, rr: .03, crown: .028, lean: .06, leanR: .06,
    top: [[-2.23, .745], [-1.9, .775], [-1.36, .805], [-.7, .86], [0, .875], [1.2, .905], [2, .92], [2.23, .915]],
    gh: { z1: -.72, z2: -.14, z3: .86, z4: 1.42, wb: .755, wr: .61, n: 11, m: 14, rake: .03, side: [-.9, -.04, .02, .7], rx: .86, tR: .9 },
    doors: [[-.7, .22], [.22, 1.04]], bumpF: { y0: .18, y1: .5, off: .04 }, bumpR: { y0: .22, y1: .54, off: .04 },
    head: { type: 'quad' }, tail: { type: 'box' }, ridge: .016, plateLow: 1, mould: 1,
  },
  mame: {
    L: 3.4, W: .745, H: 1.4, zF: -1.06, zR: 1.09, n: 6.5, m: 13, rr: .05, crown: .035, lean: .12, leanR: .05,
    top: [[-1.7, .75], [-1.45, .79], [-1.06, .83], [-.7, .87], [0, .885], [1, .895], [1.7, .89]],
    gh: { z1: -.74, z2: -.3, z3: 1.2, z4: 1.64, wb: .655, wr: .55, n: 8, m: 13, rake: .035, side: [-.9, .02, .08, .74], rx: .82, tR: .9 },
    doors: [[-.62, .5]], bumpF: { y0: .19, y1: .47, off: .03, black: 1 }, bumpR: { y0: .22, y1: .5, off: .03, black: 1 },
    head: { type: 'round' }, tail: { type: 'vert' }, ridge: .012, hip: .012, roofWing: 1, plateLow: 1, scoop: 1,
  },
  kuma: {
    L: 4.72, W: .93, H: 1.31, zF: -1.45, zR: 1.27, n: 6.5, m: 15, rr: .055, crown: .04, lean: -.1, leanR: .16,
    top: [[-2.36, .75], [-2.05, .785], [-1.45, .83], [-.8, .835], [-.2, .84], [.5, .865], [1.2, .955], [1.75, .945], [2.36, .87]],
    gh: { z1: -.46, z2: .2, z3: .78, z4: 1.82, wb: .765, wr: .585, n: 6, m: 9, rake: .05, side: [-.88, .06, .1, .4], rx: .8, tR: .9 },
    doors: [[-.38, .82]], bumpF: { y0: .18, y1: .46, off: .03 }, bumpR: { y0: .22, y1: .52, off: .03 },
    head: { type: 'muscle' }, tail: { type: 'slots' }, ridge: .018, hip: .05, scoop: 1, twinPipe: 1,
  },
};

const has = (list, id) => list.some(v => v.id === id);
export function cleanCfg(cfg) {
  const c = {}, src = cfg && typeof cfg === 'object' ? cfg : {};
  c.type = has(CARS, src.type) ? src.type : DEFAULT_CFG.type;
  c.paint = has(PAINTS, src.paint) ? src.paint : DEFAULT_CFG.paint;
  for (const op of OPTIONS) c[op.key] = has(op.values, src[op.key]) ? src[op.key] : DEFAULT_CFG[op.key];
  return c;
}
export const paintHex = id => (PAINTS.find(p => p.id === id) || PAINTS[0]).hex;
