import { slotDeps, groupLetter } from './bracket';
import { averageDuration, computeEstimates, type Estimate } from './estimate';
import { configFrom, drawGroups, generateSchedule, normalizeName, personKey, type CategoryDraw } from './schedule';
import { matchScore, randomSets, setTarget, type ScoreState } from './scoring';
import { seedPairs, presetTournament, makeCode, uid, rng, emailFor } from './seed';
import { computeStandings, isDone, type StandingRow } from './standings';
import { dayStart, eventMinutes, mockNow, parseHM, toISODate } from './time';
import type { AppState, Category, Match, Pair, RootState, SetFormat, SetScore, Side, SlotRef, Tournament, TournamentRec, TournamentStatus } from './types';

export const STATE_VERSION = 4;

const CLOCK_START = (realNow: number) => {
  const d = new Date(realNow);
  d.setHours(19, 0, 0, 0);
  return d.getTime();
};

/** Visão vazia de um torneio (sem dados). Usada em testes e no formulário "Criar novo torneio". */
export function blankView(realNow = Date.now(), tid = 'novo'): AppState {
  const base = CLOCK_START(realNow);
  return {
    tid,
    version: STATE_VERSION,
    rev: 0,
    tournament: null,
    published: false,
    pairs: [],
    draft: null,
    bracketsPublished: false,
    matches: [],
    clock: { base, runningSince: null },
    courtDelay: {},
    tvRotationSec: 10,
    lastChange: base,
    seeded: false,
  };
}

/** @deprecated nome antigo: visão vazia de um torneio. */
export const initialState = blankView;

export const CURRENT_ID = 't_copa_areia';

/** Estado inicial do demo: 2 torneios passados (finalizados) + o torneio atual (inscrições abertas). */
export function initialRoot(realNow = Date.now()): RootState {
  const base = CLOCK_START(realNow);
  const cur = blankView(realNow, CURRENT_ID);
  cur.tournament = presetTournament(realNow);
  cur.published = true;
  const curRec = recOf(cur, base - 3 * 86400_000);
  return {
    version: STATE_VERSION,
    rev: 0,
    tournaments: [curRec, ...PAST_TOURNAMENTS.map((p) => buildPastTournament(p, realNow))],
    activeId: CURRENT_ID,
    clock: { base, runningSince: null },
    tvRotationSec: 10,
  };
}

function recOf(v: AppState, createdAt: number): TournamentRec {
  return {
    id: v.tid,
    createdAt,
    tournament: v.tournament!,
    published: v.published,
    pairs: v.pairs,
    draft: v.draft,
    bracketsPublished: v.bracketsPublished,
    matches: v.matches,
    courtDelay: v.courtDelay,
    lastChange: v.lastChange,
    seeded: v.seeded,
    archived: v.archived,
  };
}

export const recById = (r: RootState, id?: string | null) => (id ? r.tournaments.find((t) => t.id === id) : undefined);

/** Monta a visão de um torneio a partir do estado raiz. */
export function viewOf(r: RootState, tid?: string | null): AppState {
  const rec = recById(r, tid);
  if (!rec) {
    const v = blankView(r.clock.base, tid ?? 'novo');
    return { ...v, rev: r.rev, clock: r.clock, tvRotationSec: r.tvRotationSec };
  }
  return {
    tid: rec.id,
    version: r.version,
    rev: r.rev,
    tournament: rec.tournament,
    published: rec.published,
    pairs: rec.pairs,
    draft: rec.draft,
    bracketsPublished: rec.bracketsPublished,
    matches: rec.matches,
    clock: r.clock,
    courtDelay: rec.courtDelay,
    tvRotationSec: r.tvRotationSec,
    lastChange: rec.lastChange,
    seeded: rec.seeded,
    archived: rec.archived,
  };
}

/** Grava a visão (alterada) de volta no estado raiz. Cria o torneio se ainda não existir. */
export function writeBack(r: RootState, v: AppState) {
  r.clock = v.clock;
  r.tvRotationSec = v.tvRotationSec;
  if (!v.tournament) return;
  const i = r.tournaments.findIndex((t) => t.id === v.tid);
  const prev = i >= 0 ? r.tournaments[i] : null;
  const rec = recOf(v, prev?.createdAt ?? mockNow(v.clock));
  if (i >= 0) r.tournaments[i] = rec;
  else r.tournaments.unshift(rec);
}

/** Cria um novo torneio no estado raiz e retorna o id. */
export function addTournament(r: RootState, t: Tournament, publish: boolean, id = uid('t')): string {
  const v = viewOf(r, id);
  v.tournament = t;
  v.published = publish;
  v.lastChange = mockNow(r.clock);
  writeBack(r, v);
  r.activeId = id;
  return id;
}

export function tournamentStatus(x: { published: boolean; bracketsPublished: boolean; matches: Match[] }): TournamentStatus {
  if (!x.published) return 'rascunho';
  if (!x.bracketsPublished) return 'inscricoes';
  if (x.matches.length && x.matches.every(isDone)) return 'finalizado';
  if (x.matches.some((m) => m.status !== 'agendado')) return 'andamento';
  return 'chaves';
}

export const STATUS_TEXT: Record<TournamentStatus, string> = {
  rascunho: 'Rascunho',
  inscricoes: 'Inscrições abertas',
  chaves: 'Chaves publicadas',
  andamento: 'Em andamento',
  finalizado: 'Finalizado',
};

/** Torneios passados (arquivados): telas do organizador ficam somente leitura. */
export const isReadOnly = (s: { archived?: boolean }) => !!s.archived;

/** Nova configuração para "Criar novo torneio": preset de vôlei de praia em outra data. */
export function newTournamentPreset(realNow = Date.now()): Tournament {
  const t = presetTournament(realNow + 21 * 86400_000);
  t.name = 'Novo torneio de vôlei de praia';
  t.pixKey = 'organizador@exemplo.com.br';
  return t;
}

// ---------------------------------------------------------------- torneios passados (exemplo)

interface PastSpec {
  id: string;
  name: string;
  date: string;
  venue: string;
  courts: number;
  fee: number;
  seed: number;
  categories: { id: string; name: string; short: string; gender: Category['gender']; level: string; pairs: number }[];
  group: SetFormat;
  knockout: SetFormat;
  groupSize: number;
  pixKey: string;
  receiver: string;
}

const PAST_TOURNAMENTS: PastSpec[] = [
  {
    id: 't_primavera',
    name: 'Torneio de Primavera Arena Batel',
    date: '2026-09-19',
    venue: 'Arena Batel Beach — Av. do Batel, 455, Curitiba - PR (fictícia)',
    courts: 2,
    fee: 100,
    seed: 919,
    groupSize: 4,
    categories: [
      { id: 'mc', name: 'Masculino C', short: 'Masc C', gender: 'M', level: 'C', pairs: 8 },
      { id: 'fc', name: 'Feminino C', short: 'Fem C', gender: 'F', level: 'C', pairs: 6 },
    ],
    group: { sets: 1, points: [18] },
    knockout: { sets: 3, points: [18, 18, 15] },
    pixKey: 'arenabatel@exemplo.com.br',
    receiver: 'Carlos Mendes — Organizador (fictício)',
  },
  {
    id: 't_outubro',
    name: 'Copa Outubro Rosa de Vôlei de Praia',
    date: '2026-10-24',
    venue: 'Praia Clube Bacacheri — Rua Rio Jordão, 88, Curitiba - PR (fictícia)',
    courts: 3,
    fee: 130,
    seed: 1024,
    groupSize: 4,
    categories: [
      { id: 'fa', name: 'Feminino Open/A', short: 'Fem A', gender: 'F', level: 'Open/A', pairs: 8 },
      { id: 'xb', name: 'Misto B', short: 'Misto B', gender: 'X', level: 'B', pairs: 8 },
      { id: 'mi', name: 'Masculino Iniciante', short: 'Masc Inic.', gender: 'M', level: 'Iniciante', pairs: 6 },
    ],
    group: { sets: 1, points: [21] },
    knockout: { sets: 3, points: [21, 21, 15] },
    pixKey: 'outubrorosa@exemplo.com.br',
    receiver: 'Carlos Mendes — Organizador (fictício)',
  },
];

const MALE = ['Lucas', 'Mateus', 'Gabriel', 'Henrique', 'Otávio', 'Rogério', 'Paulo', 'Renan', 'Alexandre', 'Murilo', 'Igor', 'Daniel', 'Fernando', 'Samuel', 'Vitor', 'Leandro', 'Jonas', 'Wagner', 'César', 'Guilherme', 'Rafael', 'Diogo', 'Tiago', 'Márcio', 'Anderson', 'Rodrigo'];
const FEMALE = ['Isabela', 'Luana', 'Raquel', 'Débora', 'Sabrina', 'Elaine', 'Michele', 'Cristiane', 'Jéssica', 'Paula', 'Yasmin', 'Lorena', 'Helena', 'Talita', 'Viviane', 'Bruna', 'Rafaela', 'Karina', 'Marina', 'Sofia', 'Gisele', 'Tatiana', 'Aline', 'Roberta', 'Priscila', 'Lívia', 'Eduarda', 'Carla', 'Silvia', 'Andressa'];
const SURNAMES = ['Silva', 'Oliveira', 'Zanella', 'Bortolini', 'Schmitt', 'Pacheco', 'Antunes', 'Ferraz', 'Moura', 'Campos', 'Pinheiro', 'Brandão', 'Siqueira', 'Tavares', 'Rezende', 'Lacerda', 'Becker', 'Gonçalves', 'Nogueira', 'Vasconcelos', 'Kruger', 'Sartori', 'Domingues', 'Hoffmann'];

function buildPastTournament(p: PastSpec, realNow: number): TournamentRec {
  const rnd = rng(p.seed);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
  const v = blankView(realNow, p.id);
  const dl = new Date(dayStart(p.date));
  dl.setDate(dl.getDate() - 2);
  const t: Tournament = {
    ...presetTournament(realNow),
    name: p.name,
    date: p.date,
    venue: p.venue,
    courts: p.courts,
    fee: p.fee,
    deadline: toISODate(dl.getTime()),
    pixKey: p.pixKey,
    receiver: p.receiver,
    categories: p.categories.map((c) => ({ id: c.id, name: c.name, short: c.short, gender: c.gender, level: c.level, maxPairs: c.pairs })),
    format: { groupSize: p.groupSize, advance: 2, group: p.group, knockout: p.knockout, thirdPlace: true },
  };
  v.tournament = t;
  v.published = true;
  v.archived = true;
  // primeiros nomes únicos no torneio: o nome curto da dupla ("Ana/Bia") não fica ambíguo
  const used = new Set<string>();
  const taken = new Set<string>();
  const person = (g: 'M' | 'F') => {
    for (;;) {
      const first = pick(g === 'M' ? MALE : FEMALE);
      if (!used.has(first)) {
        used.add(first);
        return `${first} ${pick(SURNAMES)}`;
      }
    }
  };
  const evStart = dayStart(p.date) + parseHM(t.startTime) * 60000;
  let k = 0;
  for (const c of p.categories) {
    for (let i = 0; i < c.pairs; i++, k++) {
      const genders: ['M' | 'F', 'M' | 'F'] = c.gender === 'X' ? ['M', 'F'] : [c.gender as 'M' | 'F', c.gender as 'M' | 'F'];
      const mk = (g: 'M' | 'F', j: number) => {
        const name = person(g);
        return {
          id: `${p.id}_a${k}_${j}`,
          code: makeCode(rnd, taken),
          name,
          age: 18 + Math.floor(rnd() * 27),
          phone: `4199${String(Math.floor(rnd() * 1e7)).padStart(7, '0')}`,
          email: emailFor(name),
        };
      };
      const registeredAt = evStart - (24 - k) * 18 * 3600_000 - Math.floor(rnd() * 600) * 60_000;
      const exempt = k === 2;
      v.pairs.push({
        id: `${p.id}_p${k}`,
        categoryId: c.id,
        athletes: [mk(genders[0], 0), mk(genders[1], 1)],
        status: exempt ? 'isento' : 'pago',
        registeredAt,
        paidAt: exempt ? undefined : registeredAt + (10 + Math.floor(rnd() * 600)) * 60_000,
        paidVia: exempt ? undefined : rnd() < 0.85 ? 'pix' : 'manual',
      });
    }
  }
  drawAll(v, undefined, p.seed);
  v.clock = { base: evStart, runningSince: null };
  publishBrackets(v);
  // joga o torneio inteiro, na ordem da agenda, com horários plausíveis
  for (let guard = 0; guard < 20; guard++) {
    let progress = false;
    for (const m of [...v.matches].sort((a, b) => a.scheduledStart - b.scheduledStart || a.court - b.court)) {
      if (isDone(m) || !matchReady(v, m)) continue;
      autoPlay(v, m.id, rnd);
      m.startedAt = m.scheduledStart + Math.floor(rnd() * 8);
      m.finishedAt = m.startedAt + 18 + Math.floor(rnd() * 12);
      m.calledAt = m.startedAt - 3;
      progress = true;
    }
    if (!progress) break;
  }
  v.lastChange = dayStart(p.date) + 19 * 3600_000;
  return recOf(v, dayStart(p.date) - 45 * 86400_000);
}


// ---------------------------------------------------------------- seletores

export const nowMs = (s: AppState) => mockNow(s.clock);
export const nowMin = (s: AppState) => (s.tournament ? eventMinutes(nowMs(s), s.tournament.date) : 0);

export const catById = (s: AppState, id: string): Category | undefined =>
  s.tournament?.categories.find((c) => c.id === id);

export const pairById = (s: AppState, id?: string | null): Pair | undefined =>
  id ? s.pairs.find((p) => p.id === id) : undefined;

export const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? n;
export const pairShort = (p?: Pair) => (p ? `${firstName(p.athletes[0].name)}/${firstName(p.athletes[1].name)}` : '—');
export const pairFull = (p?: Pair) => (p ? `${p.athletes[0].name} e ${p.athletes[1].name}` : '—');

export const isConfirmed = (p: Pair) => p.status === 'pago' || p.status === 'isento';
export const activePairs = (s: AppState, catId?: string) =>
  s.pairs.filter((p) => p.status !== 'cancelado' && (!catId || p.categoryId === catId));
export const confirmedPairs = (s: AppState, catId?: string) => activePairs(s, catId).filter(isConfirmed);

export function formatFor(s: AppState, m: Match): SetFormat {
  const f = s.tournament!.format;
  return m.phase === 'group' ? f.group : f.knockout;
}

export const scoreOf = (s: AppState, m: Match): ScoreState => matchScore(m, formatFor(s, m));

export function registrationState(s: AppState, cat: Category): 'aberta' | 'esgotada' | 'encerrada' {
  const t = s.tournament!;
  if (s.bracketsPublished) return 'encerrada';
  if (nowMs(s) > dayStart(t.deadline) + 86400_000 - 1) return 'encerrada';
  if (activePairs(s, cat.id).length >= cat.maxPairs) return 'esgotada';
  return 'aberta';
}

export const groupsOf = (s: AppState, catId: string): string[][] => s.draft?.groups[catId] ?? [];

export const groupMatches = (s: AppState, catId: string, g: number) =>
  s.matches.filter((m) => m.categoryId === catId && m.phase === 'group' && m.group === g);

export function standingsOf(s: AppState, catId: string, g: number): StandingRow[] {
  return computeStandings(groupsOf(s, catId)[g] ?? [], groupMatches(s, catId, g), s.tournament!.format.group);
}

export function groupComplete(s: AppState, catId: string, g: number) {
  const ms = groupMatches(s, catId, g);
  return ms.length > 0 && ms.every(isDone);
}

export function winnerPair(s: AppState, m: Match): string | null {
  if (!isDone(m)) return null;
  const [a, b] = matchPairs(s, m);
  const w = scoreOf(s, m).winner;
  return w === 'A' ? a : w === 'B' ? b : null;
}

export function loserPair(s: AppState, m: Match): string | null {
  if (!isDone(m)) return null;
  const [a, b] = matchPairs(s, m);
  const w = scoreOf(s, m).winner;
  return w === 'A' ? b : w === 'B' ? a : null;
}

export function resolveSlot(s: AppState, ref?: SlotRef, depth = 0): string | null {
  if (!ref || depth > 20) return null;
  if (ref.kind === 'group') {
    if (!groupComplete(s, ref.categoryId, ref.group)) return null;
    return standingsOf(s, ref.categoryId, ref.group)[ref.pos]?.pairId ?? null;
  }
  const src = s.matches.find((m) => m.id === ref.matchId);
  if (!src) return null;
  return ref.kind === 'winner' ? winnerPair(s, src) : loserPair(s, src);
}

export function matchPairs(s: AppState, m: Match): [string | null, string | null] {
  if (m.phase === 'group') return [m.pairA ?? null, m.pairB ?? null];
  return [resolveSlot(s, m.slotA), resolveSlot(s, m.slotB)];
}

export function slotLabel(s: AppState, ref?: SlotRef): string {
  if (!ref) return 'A definir';
  if (ref.kind === 'group') return `${ref.pos + 1}º Grupo ${groupLetter(ref.group)}`;
  const src = s.matches.find((m) => m.id === ref.matchId);
  const nm = src?.koShort ?? 'jogo';
  return `${ref.kind === 'winner' ? 'Vencedor' : 'Perdedor'} ${nm}`;
}

export function sideLabel(s: AppState, m: Match, side: Side): string {
  const [a, b] = matchPairs(s, m);
  const pid = side === 'A' ? a : b;
  if (pid) return pairShort(pairById(s, pid));
  return slotLabel(s, side === 'A' ? m.slotA : m.slotB);
}

export const phaseLabel = (m: Match) => (m.phase === 'group' ? `Grupo ${groupLetter(m.group ?? 0)}` : m.koRound ?? 'Mata-mata');

export const matchReady = (s: AppState, m: Match) => {
  const [a, b] = matchPairs(s, m);
  return !!a && !!b;
};

export function estimates(s: AppState): Map<string, Estimate> {
  const t = s.tournament;
  if (!t) return new Map();
  const avg = averageDuration(s.matches, t.matchDuration);
  return computeEstimates(s.matches, t.courts, nowMin(s), avg, s.courtDelay);
}

export function podium(s: AppState, catId: string): { first: string; second: string; third: string[] } | null {
  const ko = s.matches.filter((m) => m.categoryId === catId && m.phase === 'ko');
  const final = ko.find((m) => m.koShort === 'F');
  if (!final || !isDone(final)) return null;
  const first = winnerPair(s, final)!;
  const second = loserPair(s, final)!;
  const third: string[] = [];
  const tp = ko.find((m) => m.koShort === '3º');
  if (tp) {
    if (isDone(tp)) third.push(winnerPair(s, tp)!);
  } else {
    const semis = ko.filter((m) => m.koRound === 'Semifinal');
    if (semis.length) semis.forEach((sm) => { const l = loserPair(s, sm); if (l) third.push(l); });
    else if (groupsOf(s, catId).length === 1) {
      const row = standingsOf(s, catId, 0)[2];
      if (row) third.push(row.pairId);
    }
  }
  return { first, second, third };
}

/** Todas as partidas (resolvidas) de uma dupla. */
export function matchesOfPair(s: AppState, pairId: string): Match[] {
  return s.matches
    .filter((m) => matchPairs(s, m).includes(pairId))
    .sort((a, b) => a.scheduledStart - b.scheduledStart);
}

/** Atletas por código pessoal ou busca. */
export function athleteByCode(s: AppState, code: string) {
  const c = code.toUpperCase();
  for (const p of s.pairs) for (const a of p.athletes) if (a.code === c) return { pair: p, athlete: a };
  return null;
}

/** Todas as duplas (ativas) de uma pessoa (mesmo telefone/nome). */
export function pairsOfPerson(s: AppState, key: string): Pair[] {
  return s.pairs.filter((p) => p.status !== 'cancelado' && p.athletes.some((a) => personKey(a) === key));
}

export function searchAthletes(s: AppState, q: string) {
  const query = normalizeName(q);
  const digits = q.replace(/\D/g, '');
  if (query.length < 2 && digits.length < 4) return [];
  const seen = new Set<string>();
  const out: { name: string; code: string; key: string; cats: string[] }[] = [];
  for (const p of s.pairs) {
    if (p.status === 'cancelado') continue;
    for (const a of p.athletes) {
      const k = personKey(a);
      const hit =
        (digits.length >= 4 && a.phone.includes(digits)) || (query.length >= 2 && normalizeName(a.name).includes(query));
      if (!hit) continue;
      if (seen.has(k)) {
        const prev = out.find((o) => o.key === k)!;
        const cn = catById(s, p.categoryId)?.short ?? '';
        if (!prev.cats.includes(cn)) prev.cats.push(cn);
        continue;
      }
      seen.add(k);
      out.push({ name: a.name, code: a.code, key: k, cats: [catById(s, p.categoryId)?.short ?? ''] });
    }
  }
  return out.slice(0, 12);
}

export function finance(s: AppState) {
  const fee = s.tournament?.fee ?? 0;
  const act = activePairs(s);
  const paid = act.filter((p) => p.status === 'pago');
  const exempt = act.filter((p) => p.status === 'isento');
  const pending = act.filter((p) => p.status === 'pendente');
  const confirmed = paid.length + exempt.length;
  return {
    registered: act.length,
    paid: paid.length,
    exempt: exempt.length,
    pending: pending.length,
    confirmed,
    collected: paid.length * fee,
    receivable: pending.length * fee,
    platformFee: platformFee(confirmed, fee),
  };
}

/** Seção 9: R$ 5 por dupla confirmada, mín. R$ 80, teto R$ 600; grátis sem taxa ou com até 12 duplas. */
export function platformFee(confirmedTeams: number, eventFee: number): number {
  if (eventFee <= 0 || confirmedTeams <= 12) return 0;
  return Math.min(600, Math.max(80, confirmedTeams * 5));
}

export const courtsList = (s: AppState) => Array.from({ length: s.tournament?.courts ?? 0 }, (_, i) => i + 1);

/** Rodada atual por quadra: rodada do primeiro jogo não finalizado. */
export function currentRound(s: AppState, court: number): number | null {
  const q = s.matches.filter((m) => m.court === court && !isDone(m)).sort((a, b) => a.seq - b.seq);
  return q[0]?.round ?? null;
}

// ---------------------------------------------------------------- ações (mutam o rascunho)

export function touch(s: AppState) {
  s.lastChange = nowMs(s);
}

export function createTournament(s: AppState, t: Tournament) {
  s.tournament = t;
  s.published = true;
  touch(s);
}

export function updateTournament(s: AppState, t: Tournament) {
  s.tournament = t;
  touch(s);
}

export function takenCodes(s: AppState) {
  return new Set(s.pairs.flatMap((p) => p.athletes.map((a) => a.code)));
}

export function seedRegistrations(s: AppState) {
  if (!s.tournament) {
    s.tournament = presetTournament();
    s.published = true;
  }
  // remove semeadas anteriores e recria
  s.pairs = s.pairs.filter((p) => !p.seeded);
  const cats = new Set(s.tournament.categories.map((c) => c.id));
  s.pairs.unshift(...seedPairs(nowMs(s), takenCodes(s), cats));
  s.seeded = true;
  touch(s);
}

export interface AthleteInput {
  name: string;
  age: number;
  phone: string;
  email: string;
  guardianConsent?: boolean;
}

export function registerPair(s: AppState, categoryId: string, a: AthleteInput, b: AthleteInput): Pair {
  const taken = takenCodes(s);
  const rnd = rng(Math.floor(Math.random() * 1e9));
  const mk = (x: AthleteInput) => ({
    id: uid('a'),
    code: makeCode(rnd, taken),
    name: x.name.trim(),
    age: x.age,
    phone: x.phone.replace(/\D/g, ''),
    email: x.email.trim(),
    guardianConsent: x.guardianConsent,
  });
  const pair: Pair = { id: uid('p'), categoryId, athletes: [mk(a), mk(b)], status: 'pendente', registeredAt: nowMs(s) };
  s.pairs.push(pair);
  touch(s);
  return pair;
}

export function setPairStatus(s: AppState, pairId: string, status: Pair['status'], via?: Pair['paidVia']) {
  const p = s.pairs.find((x) => x.id === pairId);
  if (!p) return;
  p.status = status;
  if (status === 'pago') {
    p.paidAt = nowMs(s);
    p.paidVia = via ?? 'manual';
  }
  touch(s);
}

export function substituteAthlete(s: AppState, pairId: string, idx: 0 | 1, name: string, phone: string) {
  const p = s.pairs.find((x) => x.id === pairId);
  if (!p) return;
  const old = p.athletes[idx];
  p.athletes[idx] = { ...old, id: uid('a'), name: name.trim(), phone: phone.replace(/\D/g, '') || old.phone };
  touch(s);
}

/** Sorteio de todas as categorias (ou uma). */
export function drawAll(s: AppState, onlyCat?: string, seed?: number) {
  const t = s.tournament!;
  const rnd = seed != null ? rng(seed) : Math.random;
  const groups = { ...(s.draft?.groups ?? {}) };
  for (const c of t.categories) {
    if (onlyCat && c.id !== onlyCat) continue;
    groups[c.id] = drawGroups(
      confirmedPairs(s, c.id).map((p) => p.id),
      t.format.groupSize,
      rnd,
    );
  }
  s.draft = { groups };
  touch(s);
}

/** Garante que o rascunho reflete as duplas confirmadas atuais. */
export function draftIsStale(s: AppState): boolean {
  if (!s.draft || !s.tournament) return true;
  for (const c of s.tournament.categories) {
    const inDraft = new Set((s.draft.groups[c.id] ?? []).flat());
    const conf = confirmedPairs(s, c.id).map((p) => p.id);
    if (inDraft.size !== conf.length || conf.some((id) => !inDraft.has(id))) return true;
  }
  return false;
}

export function swapInDraft(s: AppState, catId: string, x: string, y: string) {
  const gs = s.draft?.groups[catId];
  if (!gs) return;
  const find = (id: string) => {
    for (let g = 0; g < gs.length; g++) {
      const i = gs[g].indexOf(id);
      if (i >= 0) return [g, i] as const;
    }
    return null;
  };
  const px = find(x);
  const py = find(y);
  if (!px || !py) return;
  gs[px[0]][px[1]] = y;
  gs[py[0]][py[1]] = x;
  touch(s);
}

export function draftDraws(s: AppState): CategoryDraw[] {
  return (s.tournament?.categories ?? [])
    .map((c) => ({ categoryId: c.id, groups: s.draft?.groups[c.id] ?? [] }))
    .filter((d) => d.groups.length > 0);
}

export function previewSchedule(s: AppState) {
  const t = s.tournament!;
  return generateSchedule(draftDraws(s), s.pairs, configFrom(t), {
    advance: t.format.advance,
    thirdPlace: t.format.thirdPlace,
    refereeDuty: t.refereeDuty,
  });
}

export function publishBrackets(s: AppState) {
  if (!s.draft || draftIsStale(s)) drawAll(s);
  const res = previewSchedule(s);
  s.matches = res.matches;
  s.bracketsPublished = true;
  s.courtDelay = {};
  touch(s);
}

export function goToEventDay(s: AppState) {
  if (!s.tournament) seedRegistrations(s);
  if (!s.seeded && s.pairs.length === 0) seedRegistrations(s);
  if (!s.bracketsPublished) publishBrackets(s);
  const t = s.tournament!;
  s.clock = { base: dayStart(t.date) + parseHM(t.startTime) * 60000, runningSince: null };
  touch(s);
}

export function advanceClock(s: AppState, minutes: number) {
  const now = nowMs(s);
  s.clock = { base: now + minutes * 60000, runningSince: s.clock.runningSince == null ? null : Date.now() };
  touch(s);
}

export function toggleClock(s: AppState) {
  const now = nowMs(s);
  s.clock = { base: now, runningSince: s.clock.runningSince == null ? Date.now() : null };
}

const findMatch = (s: AppState, id: string) => s.matches.find((m) => m.id === id);

export function callMatch(s: AppState, id: string) {
  const m = findMatch(s, id);
  if (!m || isDone(m) || m.status === 'em_jogo') return;
  m.status = 'chamado';
  m.calledAt = nowMin(s);
  touch(s);
}

export function startMatch(s: AppState, id: string) {
  const m = findMatch(s, id);
  if (!m || isDone(m)) return;
  if (m.status !== 'em_jogo') {
    m.status = 'em_jogo';
    m.startedAt = nowMin(s);
    m.checkInA = true;
    m.checkInB = true;
  }
  touch(s);
}

export function addPoint(s: AppState, id: string, side: Side) {
  const m = findMatch(s, id);
  if (!m || isDone(m)) return;
  if (m.manualSets?.length) return;
  if (scoreOf(s, m).winner) return; // aguardando "Finalizar partida"
  if (m.status !== 'em_jogo') startMatch(s, id);
  m.points.push(side);
  touch(s);
}

export function undoPoint(s: AppState, id: string) {
  const m = findMatch(s, id);
  if (!m || isDone(m)) return;
  if (m.manualSets?.length) {
    m.manualSets = null;
  } else m.points.pop();
  touch(s);
}

export function finishMatch(s: AppState, id: string) {
  const m = findMatch(s, id);
  if (!m || isDone(m)) return;
  if (!scoreOf(s, m).winner) return;
  if (m.startedAt == null) m.startedAt = nowMin(s);
  m.status = 'finalizado';
  m.finishedAt = nowMin(s);
  touch(s);
}

/** "Lançar só o placar final" (finaliza) ou "Corrigir placar" (partida já finalizada). */
export function setFinalScore(s: AppState, id: string, sets: SetScore[], by = 'Organizador') {
  const m = findMatch(s, id);
  if (!m) return;
  const wasDone = isDone(m);
  m.manualSets = sets.map((x) => ({ a: x.a, b: x.b }));
  m.woLoser = undefined;
  if (wasDone) {
    m.editedAt = nowMin(s);
    m.editedBy = by;
    if (m.status === 'wo') m.status = 'finalizado';
  } else {
    if (m.startedAt == null) m.startedAt = nowMin(s);
    m.status = 'finalizado';
    m.finishedAt = nowMin(s);
  }
  touch(s);
}

export function reopenMatch(s: AppState, id: string) {
  const m = findMatch(s, id);
  if (!m || !isDone(m)) return;
  m.status = 'em_jogo';
  m.woLoser = undefined;
  m.editedAt = nowMin(s);
  m.editedBy = 'Organizador';
  m.finishedAt = undefined;
  touch(s);
}

export function toggleCheckIn(s: AppState, id: string, side: Side) {
  const m = findMatch(s, id);
  if (!m) return;
  if (side === 'A') m.checkInA = !m.checkInA;
  else m.checkInB = !m.checkInB;
  touch(s);
}

export function declareWO(s: AppState, id: string, absent: Side) {
  const m = findMatch(s, id);
  if (!m || isDone(m)) return;
  m.status = 'wo';
  m.woLoser = absent;
  m.points = [];
  m.manualSets = null;
  m.finishedAt = nowMin(s);
  if (m.startedAt == null) m.startedAt = nowMin(s);
  touch(s);
}

/** Move a partida para outra quadra, mantendo o horário previsto. */
export function moveToCourt(s: AppState, id: string, court: number) {
  const m = findMatch(s, id);
  if (!m || m.court === court) return;
  const from = m.court;
  m.court = court;
  resequence(s, from);
  // insere na nova quadra de acordo com o horário previsto (antes de jogos não iniciados mais tardios)
  const q = s.matches.filter((x) => x.court === court && x.id !== m.id).sort((a, b) => a.seq - b.seq);
  let idx = q.findIndex((x) => !isDone(x) && x.status !== 'em_jogo' && x.scheduledStart > m.scheduledStart);
  if (idx < 0) idx = q.length;
  q.splice(idx, 0, m);
  q.forEach((x, i) => (x.seq = i + 1));
  touch(s);
}

function resequence(s: AppState, court: number) {
  s.matches
    .filter((x) => x.court === court)
    .sort((a, b) => a.seq - b.seq)
    .forEach((x, i) => (x.seq = i + 1));
}

/** Troca a ordem com o jogo anterior (dir = -1) ou seguinte (dir = 1) da mesma quadra. */
export function swapOrder(s: AppState, id: string, dir: -1 | 1) {
  const m = findMatch(s, id);
  if (!m) return;
  const q = s.matches.filter((x) => x.court === m.court).sort((a, b) => a.seq - b.seq);
  const i = q.indexOf(m);
  const o = q[i + dir];
  if (!o || isDone(o) || isDone(m) || o.status === 'em_jogo' || m.status === 'em_jogo') return;
  [m.seq, o.seq] = [o.seq, m.seq];
  [m.scheduledStart, o.scheduledStart] = [o.scheduledStart, m.scheduledStart];
  [m.round, o.round] = [o.round, m.round];
  touch(s);
}

export function injectDelay(s: AppState, court: number, minutes: number) {
  s.courtDelay = { ...s.courtDelay, [court]: Math.max(0, (s.courtDelay[court] ?? 0) + minutes) };
  touch(s);
}

export function clearDelay(s: AppState, court: number) {
  const d = { ...s.courtDelay };
  delete d[court];
  s.courtDelay = d;
  touch(s);
}

/** Próxima partida "da vez": a primeira pronta da fila de cada quadra, a mais cedo. */
export function nextPlayable(s: AppState, catId?: string): Match | null {
  const live = s.matches.find((m) => m.status === 'em_jogo' && (!catId || m.categoryId === catId));
  if (live) return live;
  const heads: Match[] = [];
  for (const c of courtsList(s)) {
    const q = s.matches
      .filter((m) => m.court === c && !isDone(m) && (!catId || m.categoryId === catId))
      .sort((a, b) => a.seq - b.seq);
    const h = q.find((m) => matchReady(s, m));
    if (h) heads.push(h);
  }
  const est = estimates(s);
  heads.sort((a, b) => (est.get(a.id)?.est ?? a.scheduledStart) - (est.get(b.id)?.est ?? b.scheduledStart) || a.court - b.court);
  return heads[0] ?? null;
}

export function autoPlay(s: AppState, id: string, rnd: () => number = Math.random) {
  const m = findMatch(s, id);
  if (!m || isDone(m) || !matchReady(s, m)) return false;
  const sets = randomSets(formatFor(s, m), rnd);
  if (m.startedAt == null) m.startedAt = nowMin(s);
  m.manualSets = sets;
  m.points = [];
  m.status = 'finalizado';
  m.finishedAt = nowMin(s);
  m.checkInA = m.checkInB = true;
  touch(s);
  return true;
}

export function autoPlayNext(s: AppState): Match | null {
  const m = nextPlayable(s);
  if (!m) return null;
  autoPlay(s, m.id);
  return m;
}

export function finishGroupStage(s: AppState, catId?: string) {
  let n = 0;
  for (const m of [...s.matches].sort((a, b) => a.scheduledStart - b.scheduledStart)) {
    if (m.phase !== 'group' || isDone(m)) continue;
    if (catId && m.categoryId !== catId) continue;
    if (autoPlay(s, m.id)) n++;
  }
  return n;
}

export function setRotation(s: AppState, sec: number) {
  s.tvRotationSec = sec;
}

/** Placar de W.O. legível, ex. para a TV. */
export const woText = (s: AppState, m: Match) => {
  const f = formatFor(s, m);
  return `W.O. (${setTarget(f, 0)}–0)`;
};

export const deps = slotDeps;
