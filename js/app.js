import { $, E, ACOES, FORMULARIOS, TROCAS, carregar, fecharFolha, folha, recalcular, verDia } from './nucleo.js';
import { baterRelogio, desenharHoje } from './hoje.js';
import { arrumar, desenharTarefas } from './tarefas.js';
import { desenharTrilho, mesAtual } from './trilho.js';
import { desenharPeso } from './peso.js';
import { copiaAtrasada, desenharSemana, revisaoPorFazer } from './semana.js';
import * as R from './regras.js';

const ECRAS = { hoje: desenharHoje, tarefas: desenharTarefas, trilho: desenharTrilho, peso: desenharPeso, semana: desenharSemana };
let ecra = 'hoje';

function desenhar() {
  recalcular();
  ECRAS[ecra]();
  if (ecra === 'semana') mostrarVersao();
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

const PASSOS = ['marcar', 'minimo', 'comecar', 'acabar', 'entregar'];
let ultimoPasso = -1e3, aEnviar = false;
document.addEventListener('click', async e => {
  // Tocar em qualquer ponto da linha vale como tocar no círculo.
  const b = e.target.closest('[data-a]') || e.target.closest('.lista li')?.querySelector('.anel'); if (!b) return;
  // Um toque duplo não pode marcar também o passo que aparece no mesmo sítio.
  if (PASSOS.includes(b.dataset.a)) { if (e.timeStamp - ultimoPasso < 500) return; ultimoPasso = e.timeStamp; }
  if (!E.config) return ACOES.recarregar();
  if (verDia()) await arrumar();
  await ACOES[b.dataset.a]?.(b.dataset.id, b);
  desenhar();
});
document.addEventListener('submit', async e => {
  e.preventDefault(); if (aEnviar) return;
  aEnviar = true;
  try { if (verDia()) await arrumar(); await FORMULARIOS[e.target.dataset.f]?.(e.target); } finally { aEnviar = false; }
  desenhar();
  if (escrever()) porAVista(); // a lista cresceu
});
document.addEventListener('change', async e => {
  const f = TROCAS[e.target.id]; if (!f) return;
  await f(e.target.checked, e.target); desenhar();
});

let minuto = -1;
async function bater() {
  baterRelogio();
  const m = new Date().getMinutes();
  if (m === minuto || folha.open) return;
  minuto = m;
  if (verDia()) await arrumar();
  if (ecra === 'hoje' && !$('#agora').contains(document.activeElement)) desenhar();
}
// ---------- teclado do iPhone ----------
// O iOS empurra a página para cima quando o campo ficaria tapado. Aqui o campo sobe antes, só o necessário,
// e a barra de baixo esconde-se, para se ver sempre o que se está a escrever.
const campoTarefa = $('[data-f=tarefa] input');
let toque = 0, posicao = 0;
const escrever = () => document.body.classList.contains('a-escrever');
function porAVista() {
  const limite = innerHeight * .42, fundo = campoTarefa.getBoundingClientRect().bottom;
  if (fundo > limite) scrollBy({ top: fundo - limite, behavior: 'instant' });
}
campoTarefa.addEventListener('touchstart', e => { toque = e.touches[0].clientY; }, { passive: true });
campoTarefa.addEventListener('touchend', e => {
  if (document.activeElement === campoTarefa || Math.abs(e.changedTouches[0].clientY - toque) > 8) return;
  e.preventDefault();
  posicao = scrollY;
  document.body.classList.add('a-escrever');
  porAVista();
  campoTarefa.focus({ preventScroll: true });
});
// A barra só volta um pouco depois, para não aparecer debaixo do dedo a meio de um toque.
campoTarefa.addEventListener('focus', () => document.body.classList.add('campo-ativo'));
campoTarefa.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== campoTarefa) document.body.classList.remove('campo-ativo'); }, 250));
// Espera um pouco: tocar em "+" não pode mudar a página de sítio a meio do toque.
campoTarefa.addEventListener('blur', () => setTimeout(() => {
  if (document.activeElement === campoTarefa || !escrever()) return;
  document.body.classList.remove('a-escrever');
  scrollTo({ top: posicao, behavior: 'instant' });
}, 250));
$('[data-f=tarefa] button').addEventListener('mousedown', e => e.preventDefault()); // o teclado fica aberto para a próxima tarefa

// Mantém a folha encostada ao teclado, e o campo em uso à vista.
// No iOS 26 a altura visível pode ficar uns 24px mais curta depois de o teclado fechar: diferenças pequenas não contam.
function ajustarFolha() {
  const v = visualViewport, altura = innerHeight - v.height, raiz = document.documentElement.style;
  const aberto = altura > 100;
  document.body.classList.toggle('teclado', aberto);
  raiz.setProperty('--teclado', `${aberto ? Math.max(0, altura - v.offsetTop) : 0}px`);
  raiz.setProperty('--visivel', aberto ? `${v.height}px` : '100dvh');
  const campo = document.activeElement;
  if (!aberto || !folha.open || !folha.contains(campo) || !campo.matches('input,textarea')) return;
  const f = folha.getBoundingClientRect(), q = campo.getBoundingClientRect();
  if (q.bottom > f.bottom - 16) folha.scrollTop += q.bottom - f.bottom + 16;
  else if (q.top < f.top + 40) folha.scrollTop += q.top - f.top - 40;
}
if (window.visualViewport) for (const x of ['resize', 'scroll']) visualViewport.addEventListener(x, ajustarFolha);
folha.addEventListener('focusin', () => setTimeout(ajustarFolha, 50));
const guarda = await carregar().catch(e => { console.error(e); return 'falhou'; });
if (guarda === 'falhou') {
  // Nunca mostrar uma app vazia a quem já tem dados.
  document.body.dataset.ecra = 'erro'; $('#e-hoje').hidden = true; $('#erro-dados').hidden = false;
} else {
  recalcular(); await arrumar(); abrirEcra('hoje'); desenhar();
  setInterval(bater, 1000);
  document.addEventListener('visibilitychange', async () => { if (!document.hidden) { if (verDia()) { fecharFolha(); await arrumar(); } if (!folha.open) desenhar(); } });
  if (guarda === 'memoria') $('#sem-dados').hidden = false;
}
// Versão instalada, para se saber se o iPhone já tem a última.
async function mostrarVersao() {
  const v = $('#versao'); if (!v || !window.caches) return;
  const k = (await caches.keys()).filter(x => x.startsWith('trilho-')).at(-1);
  if (k) v.textContent = `Versão ${k.slice(7)}`;
}
// Atualizações: procura uma ao abrir e ao voltar à app, e recarrega quando não há nada a meio.
if ('serviceWorker' in navigator) {
  const tinha = Boolean(navigator.serviceWorker.controller);
  let nova = false;
  const recarregar = () => { if (nova && !folha.open && document.activeElement !== campoTarefa && !campoTarefa.value) { nova = false; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => { nova = tinha; recarregar(); });
  document.addEventListener('visibilitychange', () => {
    recarregar();
    if (!document.hidden) navigator.serviceWorker.getRegistration().then(g => g?.update()).catch(() => {});
  });
  navigator.serviceWorker.register('./sw.js').catch(e => console.info('Sem modo offline:', e.message));
}
