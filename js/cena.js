// Cena do ecrã Hoje: serra e lago em aguarela. A luz muda com a hora, e a água sobe com os hábitos do dia.
import { TROCOS, eNoite } from './regras.js';

const L = 390, A = 470, S = 1.5, W = L * S, H = A * S; // tamanho do desenho e pontos por unidade
const FUNDO_LAGO = 366, SUBIDA = 42;
// hora de luz, céu em cima, céu em baixo, serra à sombra, serra ao sol, longe, encosta
const PALETA = [
  [6, '#33476a', '#8a90a6', '#31466a', '#57688a', '#8d9ab0', '#22324b'], [7.25, '#b5cbd6', '#f8dcc4', '#4f6f8e', '#8fa0b4', '#dcc4bc', '#3f5f68'],
  [10, '#a9d0dc', '#f4f3e6', '#3f7390', '#86aebb', '#c5d8d4', '#3c6a5d'], [15, '#9ecbdb', '#f5f2e0', '#42738a', '#8db2b8', '#cbd9cb', '#43705a'],
  [18.25, '#b4bace', '#f8c6a0', '#575f8a', '#a58ea4', '#e6b8a4', '#3f4f5e'], [19.75, '#43507a', '#c794a2', '#3b4672', '#6e6a92', '#a58aa2', '#27324c'],
  [21.5, '#16233c', '#3c5372', '#1d2f4e', '#31496c', '#45607f', '#121e33'],
].map(p => [p[0], ...p.slice(1).map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)))]);

// ---------- cor e ruído ----------
const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const suave = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const css = c => `rgb(${c.map(Math.round)})`;
const acaso = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295; };
function ruido(x, y) {
  const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const p = acaso(a, b), q = acaso(a + 1, b), r = acaso(a, b + 1), s = acaso(a + 1, b + 1);
  return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
}
function nuvem(x, y, o = 4) { let s = 0; for (let a = .5; o--; a /= 2) { s += a * ruido(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; } return s; }
function crista(x, y, o) { let s = 0; for (let a = .55; o--; a /= 2) { s += a * (1 - Math.abs(2 * ruido(x, y) - 1)); x = x * 2.07 + 11; y = y * 2.07 + 5; } return s; }

const CRISTAS = [
  x => 246 - 40 * crista(x / 130 + 1, 3, 4),
  x => 148 + (x < 214 ? (214 - x) * .62 : (x - 214) * .7) - (1 - Math.exp(-Math.abs(x - 214) / 30)) * 34 * (crista(x / 52 + 4, 2, 4) - .6),
  x => 318 - 62 * Math.exp(-(((x - 20) / 95) ** 2)) - 44 * Math.exp(-(((x - 392) / 88) ** 2)) + 7 * nuvem(x / 10, 3, 2),
];
// O papel, as manchas e o relevo calculam-se uma vez. Depois só muda a cor.
let M = null;
function preparar() {
  const n = W * H, grao = new Float32Array(n), mancha = new Float32Array(n), ravina = new Float32Array(n), neve = new Float32Array(n), lado = new Float32Array(n);
  const linhas = CRISTAS.map(f => Float32Array.from({ length: W }, (_, x) => f(x / S)));
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const X = x / S, Y = y / S, g = ruido(X / 1.3, Y / 1.3) * .6 + ruido(X / 2.6, Y / 2.6) * .4, f = nuvem(X / 46 + ruido(X / 30, Y / 30) * .7, Y / 46);
    grao[i] = g; mancha[i] = f;
    const d = Y - linhas[1][x];
    if (d < 0 || Y > linhas[2][x] + 1) continue;
    const r = crista((X - 214) / (Y - 104) * 4 + f, Y / 130, 3);
    ravina[i] = .72 + .5 * lim((r - .35) * 1.4);
    neve[i] = 1 - .84 * (1 - suave(-5, 5, Y - 188 - 46 * (r - .5))) * suave(0, 2, d);
    lado[i] = suave(-14, 14, 214 - X + 68 * (nuvem(Y / 24, 7, 3) - .45));
  }
  const terra = new ImageData(W, H);
  return { grao, mancha, ravina, neve, lado, linhas, terra };
}
function cores(luz) {
  const h = lim(luz, 6, 21.5); let i = 0; while (i < PALETA.length - 2 && h > PALETA[i + 1][0]) i++;
  const a = PALETA[i], b = PALETA[i + 1], t = lim((h - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((c, k) => mix(c, b[k + 1], t));
}
function pintarTerra(luz) {
  const c = cores(luz), noite = eNoite(luz), D = M.terra.data, papel = noite ? [30, 44, 68] : [252, 250, 241];
  const t = noite ? lim((luz - 19) / 5) : (luz - 6.5) / 12.5, ax = lim(.1 + .8 * t) * L, ay = Math.max(140, 235 - Math.sin(Math.PI * lim(t, .02, .98)) * 150);
  const vira = noite ? -.5 : Math.cos(Math.PI * t), astro = noite ? [238, 236, 220] : [255, 240, 205];
  const FORCA = [.5, .86, .9], PERDE = [.9, .72, .1], FIM = [90, 170, 90], COR = [c[3], c[2], c[5]];
  for (let y = 0, i = 0; y < H; y++) {
    const Y = y / S, ceu = mix(c[0], c[1], suave(30, 290, Y));
    for (let x = 0; x < W; x++, i++) {
      const X = x / S, f = M.mancha[i], g = M.grao[i], raio = Math.hypot(X - ax, Y - ay) + f * 9;
      let k = mix(papel, ceu, lim(.45 + f * .95 + (g - .5) * .12));
      k = mix(k, astro, (1 - suave(18, 25, raio)) * .95 + (raio < 300 ? Math.exp(-raio / 60) * .25 : 0));
      for (let j = 0; j < 3; j++) {
        const d = Y - M.linhas[j][x]; if (d < 0) continue;
        let a = FORCA[j] * (.55 + f * .75) * (1 + (g - .5) * .34) + (d < 12 ? .28 * Math.exp(-d / 1.6) : 0), q = COR[j];
        a *= 1 - PERDE[j] * suave(10, FIM[j], d + f * 40);
        if (j === 1) { const s = M.lado[i]; q = mix(q, c[3], (vira > 0 ? s : 1 - s) * Math.abs(vira) * .75); a *= (M.ravina[i] || 1) * (M.neve[i] || 1); }
        k = mix(k, q, lim(a));
      }
      const o = i * 4; D[o] = k[0]; D[o + 1] = k[1]; D[o + 2] = k[2]; D[o + 3] = 255;
    }
  }
  return { c, papel, luz };
}
// O lago é um reflexo do que está pintado por cima. Só se repinta esta faixa quando a água sobe.
function pintarLago(ctx, { c, papel }, agua) {
  const nivel = FUNDO_LAGO - agua * SUBIDA, y0 = Math.floor((FUNDO_LAGO - SUBIDA - 6) * S), faixa = ctx.createImageData(W, H - y0), D = faixa.data, T = M.terra.data;
  D.set(T.subarray(y0 * W * 4));
  for (let y = y0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, d = y / S - nivel - (M.mancha[x + W * 600] - .5) * 5; if (d < 0) continue;
    const Y = Math.max(2, (nivel - d * 1.25) * S | 0), X = lim(x + (Math.sin(d * .9 + M.mancha[i] * 9) * d * .05 * S | 0), 0, W - 1), o = (Y * W + X) * 4;
    let k = mix([T[o], T[o + 1], T[o + 2]], c[2], .2 + .2 * suave(0, 90, d));
    const brilho = ruido(x / S / 34, y / S / 1.7);
    if (brilho > .74) k = mix(k, papel, (brilho - .74) * 2);
    if (d < 1.5) k = mix(k, papel, .55);
    const q = (i - y0 * W) * 4; D[q] = k[0]; D[q + 1] = k[1]; D[q + 2] = k[2];
  }
  ctx.putImageData(faixa, 0, y0);
}

// ---------- trilho ----------
const POR_TROCO = 8, CAMINHO = Array.from({ length: TROCOS * POR_TROCO + 1 }, (_, i) => {
  const u = i / (TROCOS * POR_TROCO), y = 326 - 175 * u;
  return [214 + 10 * (1 - u) + ((y - 151) * .24 + 2) * Math.sin(u * Math.PI * 7 + .5) * (.55 + .45 * Math.cos(u * 3)), y];
});
const traco = p => `M${p.map(q => q.map(v => v.toFixed(1))).join('L')}`;
function trilho(feitos, noite, c) {
  const k = feitos * POR_TROCO, [x, y] = CAMINHO[k], falta = noite ? '#a5b8cf' : css(mix(c[5], [0, 0, 0], .1));
  return `${feitos < TROCOS ? `<path d="${traco(CAMINHO.slice(k))}" fill="none" stroke="${falta}" stroke-width="1.8" stroke-dasharray=".1 5" stroke-linecap="round"/>` : ''}
    ${k ? `<path d="${traco(CAMINHO.slice(0, k + 1))}" fill="none" stroke="${noite ? '#f7dca0' : '#fffdf2'}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
    <g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="14" fill="${noite ? '#f7dca0' : '#fff'}" opacity=".4"/><path d="M0-22L9-17 0-12" fill="#c8553d"/><path d="M0-22V2" stroke="${noite ? '#f5f0ea' : '#22343f'}" stroke-width="2" stroke-linecap="round"/></g>`;
}
// Cor do texto sobre o céu: a que tiver mais contraste com o que está atrás.
const lum = c => { const q = c.map(v => ((v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * q[0] + .7152 * q[1] + .0722 * q[2]; };

let estado = null, pedido = 0, atual = { passo: null, agua: null, trocos: null };
// luz: hora de luz. agua: de 0 a 1. Só refaz o que mudou.
export function desenharCena(cena, { luz, agua, trocos }) {
  const passo = Math.round(luz * 6) / 6, tela = cena.querySelector('canvas'); // a cor muda de 10 em 10 minutos
  const mudouLuz = passo !== atual.passo, mudouAgua = agua !== atual.agua, c = cores(passo), noite = eNoite(passo);
  if (!mudouLuz && !mudouAgua && trocos === atual.trocos) return;
  if (mudouLuz) {
    const atras = mix(c[0], c[1], .15), l = lum(atras);
    cena.parentElement.style.setProperty('--ceu', 1.05 / (l + .05) > (l + .05) / .056 ? '#fffaf0' : '#101a1c');
    cena.parentElement.style.setProperty('--halo', css(atras));
    cena.style.background = `linear-gradient(${css(c[0])},${css(c[1])} 60%,${css(c[2])})`;
  }
  cena.querySelector('svg').innerHTML = trilho(trocos, noite, c);
  const antes = atual.agua ?? agua; atual = { passo, agua, trocos };
  cancelAnimationFrame(pedido);
  const parado = antes === agua || !estado || matchMedia('(prefers-reduced-motion:reduce)').matches;
  // A pintura espera que o ecrã apareça, para abrir depressa.
  pedido = requestAnimationFrame(() => setTimeout(() => {
    if (!M) { M = preparar(); tela.width = W; tela.height = H; }
    const ctx = tela.getContext('2d');
    if (estado?.luz !== atual.passo) { estado = pintarTerra(atual.passo); ctx.putImageData(M.terra, 0, 0); }
    if (parado) { pintarLago(ctx, estado, atual.agua); tela.classList.add('pronta'); return; }
    const inicio = performance.now(), passoAgua = agora => {
      const t = suave(0, 700, agora - inicio);
      pintarLago(ctx, estado, antes + (agua - antes) * t);
      if (t < 1) pedido = requestAnimationFrame(passoAgua);
    };
    passoAgua(inicio);
  }));
}
