import { $, E, ACOES, FORMULARIOS, TROCAS, carregar, fecharFolha, folha, recalcular, verDia } from './nucleo.js';
import { baterRelogio, desenharHoje } from './hoje.js';
import { desenharTrilho, mesAtual } from './trilho.js';
import { desenharPeso } from './peso.js';
import { copiaAtrasada, desenharSemana, revisaoPorFazer } from './semana.js';
import * as R from './regras.js';

const ECRAS = { hoje: desenharHoje, trilho: desenharTrilho, peso: desenharPeso, semana: desenharSemana };
let ecra = 'hoje';

function desenhar() {
  recalcular();
  ECRAS[ecra]();
  $('#aviso-copia').hidden = !copiaAtrasada();
  $('#aviso-copia span').textContent = E.config.ultimaCopia ? 'A última cópia dos teus dados tem mais de 14 dias.' : 'Ainda não guardaste nenhuma cópia dos teus dados.';
  $('#aviso-revisao').hidden = !(revisaoPorFazer() && [0, 6].includes(R.diasEntre(R.segundaDe(E.hoje), E.hoje)));
}
function abrirEcra(nome) {
  if (nome === 'trilho') mesAtual();
  ecra = nome; document.body.dataset.ecra = nome;
  for (const n in ECRAS) $(`#e-${n}`).hidden = n !== nome;
  document.querySelectorAll('nav button').forEach(b => b.dataset.id === nome ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  scrollTo(0, 0);
}
ACOES.ecra = abrirEcra;
ACOES.recarregar = () => location.reload();

const PASSOS = ['marcar', 'minimo', 'comecar', 'acabar', 'riscar', 'entregar'];
let ultimoPasso = -1e3, aEnviar = false;
document.addEventListener('click', async e => {
  // Tocar em qualquer ponto da linha vale como tocar no círculo.
  const b = e.target.closest('[data-a]') || e.target.closest('.lista li')?.querySelector('.anel'); if (!b) return;
  // Um toque duplo não pode marcar também o passo que aparece no mesmo sítio.
  if (PASSOS.includes(b.dataset.a)) { if (e.timeStamp - ultimoPasso < 500) return; ultimoPasso = e.timeStamp; }
  if (!E.config) return ACOES.recarregar();
  verDia();
  await ACOES[b.dataset.a]?.(b.dataset.id, b);
  desenhar();
});
document.addEventListener('submit', async e => {
  e.preventDefault(); if (aEnviar) return;
  aEnviar = true; verDia();
  try { await FORMULARIOS[e.target.dataset.f]?.(e.target); } finally { aEnviar = false; }
  desenhar();
});
document.addEventListener('change', async e => {
  const f = TROCAS[e.target.id]; if (!f) return;
  await f(e.target.checked, e.target); desenhar();
});

let minuto = -1;
function bater() {
  baterRelogio();
  const m = new Date().getMinutes();
  if (m === minuto || folha.open) return;
  minuto = m;
  if (verDia() || (ecra === 'hoje' && !$('#agora').contains(document.activeElement))) desenhar();
}
// Mantém a folha acima do teclado do iPhone.
// No iOS 26 a altura visível pode ficar uns 24px mais curta depois de o teclado fechar: diferenças pequenas não contam.
visualViewport?.addEventListener('resize', () => { const t = innerHeight - visualViewport.height; document.documentElement.style.setProperty('--teclado', `${t > 100 ? t : 0}px`); });
// Em ecrãs largos (Mac) mostra mais serra, em vez de a ampliar.
const largo = matchMedia('(min-width:560px)');
const ajustarSerra = () => $('.serra').setAttribute('viewBox', largo.matches ? '-60 0 520 270' : '0 0 393 270');
largo.addEventListener('change', ajustarSerra); ajustarSerra();

const guarda = await carregar().catch(e => { console.error(e); return 'falhou'; });
if (guarda === 'falhou') {
  // Nunca mostrar uma app vazia a quem já tem dados.
  document.body.dataset.ecra = 'erro'; $('#e-hoje').hidden = true; $('#erro-dados').hidden = false;
} else {
  abrirEcra('hoje'); desenhar();
  setInterval(bater, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (verDia()) fecharFolha(); if (!folha.open) desenhar(); } });
  if (guarda === 'memoria') $('#sem-dados').hidden = false;
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(e => console.info('Sem modo offline:', e.message));
