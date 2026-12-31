// Correr com: node --test testes/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as R from '../js/regras.js';

const reg = (feitos = [], extra = {}) => ({ feitos: Object.fromEntries(feitos.map(f => [f, true])), minimos: {}, ...extra });

test('o dia muda às 4h, em hora local', () => {
  assert.equal(R.diaDe(new Date(2027, 0, 1, 3, 59)), '2026-12-31');
  assert.equal(R.diaDe(new Date(2027, 0, 1, 4, 0)), '2027-01-01');
});
test('contas com datas atravessam a mudança da hora', () => {
  assert.equal(R.diasEntre('2027-03-27', '2027-03-29'), 2);
  assert.equal(R.somarDias('2027-10-30', 2), '2027-11-01');
  assert.equal(R.segundaDe('2027-01-03'), '2026-12-28');
});
test('13 feriados nacionais, com os móveis de 2027', () => {
  const f = R.feriados(2027);
  assert.equal(f.length, 13);
  for (const d of ['2027-03-26', '2027-03-28', '2027-05-27']) assert.ok(f.includes(d), d);
});
test('alvo: dia útil usa o nível, os outros menos 2 com mínimo 2', () => {
  assert.equal(R.alvoDoDia(3, true), 3);
  assert.equal(R.alvoDoDia(3, false), 2);
  assert.equal(R.alvoDoDia(8, false), 6);
  assert.equal(R.diaUtil('2027-01-01'), false);
  assert.equal(R.diaUtil('2027-01-02'), false);
  assert.equal(R.diaUtil('2027-01-04'), true);
  assert.equal(R.diaUtil('2027-01-04', true), false);
});
test('em dia útil as candidaturas são obrigatórias, a não ser que se desligue', () => {
  const tres = reg(['caminhar', 'casa', 'treino']);
  assert.equal(R.estadoDoDia('2027-01-04', tres, 3).cumprido, false);
  assert.equal(R.estadoDoDia('2027-01-04', tres, 3, false).cumprido, true);
  assert.equal(R.estadoDoDia('2027-01-04', reg(['caminhar', 'casa', 'candidaturas']), 3).cumprido, true);
  assert.equal(R.estadoDoDia('2027-01-02', reg(['caminhar', 'casa']), 3).cumprido, true);
});
test('dia mau fica cumprido com os 3 mínimos', () => {
  const m = { andar: true, candidatura: true };
  assert.equal(R.estadoDoDia('2027-01-04', reg([], { mau: true, minimos: m }), 8).cumprido, false);
  assert.equal(R.estadoDoDia('2027-01-04', reg([], { mau: true, minimos: { ...m, projeto: true } }), 8).cumprido, true);
});
test('próximos passos respeitam a ordem e a hora', () => {
  const h = [{ id: 'a', ate: '10:30' }, { id: 'b' }, { id: 'c', das: '13:00' }, { id: 'd' }];
  const ids = (hora, feitos = {}) => R.proximos(h, feitos, new Date(2027, 0, 4, hora, 0)).map(x => x.id).join('');
  assert.equal(ids(9), 'abdc');
  assert.equal(ids(11), 'bdac');
  assert.equal(ids(14, { b: true }), 'cda');
  assert.equal(ids(1), 'bcda');
});
test('quando um marco passa, mostra o seguinte', () => {
  const m = [{ nome: 'b', data: '2027-02-01' }, { nome: 'a', data: '2027-01-10' }];
  assert.equal(R.proximoMarco(m, '2027-01-10').nome, 'a');
  assert.equal(R.proximoMarco(m, '2027-01-11').nome, 'b');
  assert.equal(R.proximoMarco(m, '2027-02-02'), null);
});
test('a versão do modo offline corresponde aos ficheiros', () => {
  const raiz = new URL('../', import.meta.url), sw = readFileSync(new URL('sw.js', raiz), 'utf8');
  const lista = [...sw.match(/FICHEIROS = \[(.*?)\]/s)[1].matchAll(/'(.+?)'/g)].map(m => m[1]).filter(f => f !== './');
  const h = createHash('sha256');
  for (const f of lista) h.update(readFileSync(new URL(f, raiz)));
  assert.equal(sw.match(/VERSAO = '(.*?)'/)[1], h.digest('hex').slice(0, 10), 'atualiza VERSAO em sw.js');
});
