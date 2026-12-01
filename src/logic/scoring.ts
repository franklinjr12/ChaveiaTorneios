import type { Match, SetFormat, SetScore, Side } from './types';

export interface ScoreState {
  sets: SetScore[]; // sets finalizados
  current: SetScore; // set em andamento
  setsWonA: number;
  setsWonB: number;
  setIndex: number; // índice do set atual (0-based)
  winner: Side | null; // definido quando alguém atingiu os sets necessários
}

export const setsToWin = (f: SetFormat) => Math.floor(f.sets / 2) + 1;

export const setTarget = (f: SetFormat, index: number) =>
  f.points[Math.min(index, f.points.length - 1)] ?? 21;

/** O set termina ao atingir o alvo com 2 pontos de vantagem. */
export function isSetOver(s: SetScore, target: number): Side | null {
  if (s.a >= target && s.a - s.b >= 2) return 'A';
  if (s.b >= target && s.b - s.a >= 2) return 'B';
  return null;
}

/** Reconstrói o placar a partir do histórico ponto a ponto. */
export function replay(points: Side[], f: SetFormat): ScoreState {
  const st: ScoreState = { sets: [], current: { a: 0, b: 0 }, setsWonA: 0, setsWonB: 0, setIndex: 0, winner: null };
  for (const p of points) {
    if (st.winner) break; // pontos após o fim são ignorados
    addPointInPlace(st, p, f);
  }
  return st;
}

function addPointInPlace(st: ScoreState, side: Side, f: SetFormat) {
  if (side === 'A') st.current.a++;
  else st.current.b++;
  const w = isSetOver(st.current, setTarget(f, st.setIndex));
  if (w) {
    st.sets.push({ ...st.current });
    if (w === 'A') st.setsWonA++;
    else st.setsWonB++;
    st.current = { a: 0, b: 0 };
    st.setIndex++;
    const need = setsToWin(f);
    if (st.setsWonA >= need) st.winner = 'A';
    else if (st.setsWonB >= need) st.winner = 'B';
  }
}

/** Placar a partir de sets lançados manualmente. */
export function fromSets(sets: SetScore[], f: SetFormat): ScoreState {
  let wa = 0;
  let wb = 0;
  const done: SetScore[] = [];
  const need = setsToWin(f);
  for (const s of sets) {
    if (wa >= need || wb >= need) break;
    done.push({ ...s });
    if (s.a > s.b) wa++;
    else if (s.b > s.a) wb++;
  }
  const winner: Side | null = wa >= need ? 'A' : wb >= need ? 'B' : null;
  return { sets: done, current: { a: 0, b: 0 }, setsWonA: wa, setsWonB: wb, setIndex: done.length, winner };
}

export function matchScore(m: Match, f: SetFormat): ScoreState {
  if (m.status === 'wo' && m.woLoser) return fromSets(woSets(m.woLoser, f), f);
  if (m.manualSets && m.manualSets.length) return fromSets(m.manualSets, f);
  return replay(m.points, f);
}

/** Placar padrão de W.O.: o vencedor marca o alvo de cada set necessário, o ausente 0. */
export function woSets(loser: Side, f: SetFormat): SetScore[] {
  const out: SetScore[] = [];
  for (let i = 0; i < setsToWin(f); i++) {
    const t = setTarget(f, i);
    out.push(loser === 'A' ? { a: 0, b: t } : { a: t, b: 0 });
  }
  return out;
}

/** Valida o placar final lançado manualmente. Retorna mensagem de erro ou null. */
export function validateFinalSets(sets: SetScore[], f: SetFormat): string | null {
  if (!sets.length) return 'Informe o placar de ao menos um set.';
  const need = setsToWin(f);
  let wa = 0;
  let wb = 0;
  for (let i = 0; i < sets.length; i++) {
    const s = sets[i];
    if (wa >= need || wb >= need) return `O set ${i + 1} não deveria existir: a partida já terminou.`;
    if (!Number.isInteger(s.a) || !Number.isInteger(s.b) || s.a < 0 || s.b < 0)
      return `Set ${i + 1}: use números inteiros.`;
    const t = setTarget(f, i);
    const w = isSetOver(s, t);
    if (!w) return `Set ${i + 1}: o vencedor precisa chegar a ${t} com 2 pontos de vantagem.`;
    const hi = Math.max(s.a, s.b);
    const lo = Math.min(s.a, s.b);
    if (hi > t && hi - lo !== 2) return `Set ${i + 1}: acima de ${t}, a diferença final deve ser de 2 pontos.`;
    if (w === 'A') wa++;
    else wb++;
  }
  if (wa < need && wb < need) return `Faltam sets: são necessários ${need} set(s) vencido(s).`;
  return null;
}

export const formatLabel = (f: SetFormat) =>
  f.sets === 1 ? `1 set de ${f.points[0]}` : `Melhor de ${f.sets}: ${Array.from({ length: f.sets }, (_, i) => setTarget(f, i)).join(' / ')}`;

/** Totais de pontos (pró/contra do lado A) de uma partida. */
export function pointTotals(sc: ScoreState): { a: number; b: number } {
  let a = sc.current.a;
  let b = sc.current.b;
  for (const s of sc.sets) {
    a += s.a;
    b += s.b;
  }
  return { a, b };
}

/** Gera um placar plausível (para "Simular próximo placar"). */
export function randomSets(f: SetFormat, rnd: () => number = Math.random): SetScore[] {
  const need = setsToWin(f);
  const favA = rnd() < 0.5;
  let wa = 0;
  let wb = 0;
  const out: SetScore[] = [];
  let i = 0;
  while (wa < need && wb < need) {
    const t = setTarget(f, i);
    // o favorito vence ~70% dos sets
    const aWins = rnd() < (favA ? 0.7 : 0.3);
    let lo = Math.max(0, t - 2 - Math.floor(rnd() * 8));
    let hi = t;
    if (lo === t - 2 && rnd() < 0.4) {
      // set "na vantagem"
      const extra = 1 + Math.floor(rnd() * 3);
      lo = t - 1 + extra - 1;
      hi = lo + 2;
    }
    if (hi - lo < 2) hi = lo + 2; // alvos muito baixos (ex.: 1): ainda vale a vantagem de 2
    out.push(aWins ? { a: hi, b: lo } : { a: lo, b: hi });
    if (aWins) wa++;
    else wb++;
    i++;
  }
  return out;
}
