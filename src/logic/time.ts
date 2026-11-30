import type { Clock } from './types';

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** "08:30" -> 510 */
export function parseHM(hm: string): number {
  const [h, m] = hm.split(':').map((x) => parseInt(x, 10));
  return (h || 0) * 60 + (m || 0);
}

/** 510 -> "08:30" */
export function fmtHM(min: number): string {
  const m = Math.round(min);
  const h = Math.floor(m / 60);
  return `${pad2(((h % 24) + 24) % 24)}:${pad2(((m % 60) + 60) % 60)}`;
}

/** epoch ms (hora local) do início (00:00) de uma data YYYY-MM-DD */
export function dayStart(date: string): number {
  const [y, mo, d] = date.split('-').map((x) => parseInt(x, 10));
  return new Date(y, mo - 1, d, 0, 0, 0, 0).getTime();
}

export function mockNow(c: Clock, realNow = Date.now()): number {
  return c.runningSince == null ? c.base : c.base + (realNow - c.runningSince);
}

/** Minutos desde 00:00 do dia do evento (negativo antes do dia). */
export function eventMinutes(nowMs: number, date: string): number {
  return Math.floor((nowMs - dayStart(date)) / 60000);
}

export function fmtClock(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function fmtDateShort(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
}

export function fmtDateLong(date: string): string {
  const d = new Date(dayStart(date));
  return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}

export function fmtDateBR(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

export function toISODate(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export const fmtMoney = (v: number) =>
  'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
