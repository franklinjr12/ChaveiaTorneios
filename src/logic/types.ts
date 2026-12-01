// Modelo de dados do demo (somente frontend, persistido em localStorage).

export type Side = 'A' | 'B';

export interface SetFormat {
  /** 1 ou 3 sets */
  sets: number;
  /** pontos-alvo por set, ex.: [18] ou [21, 21, 15] */
  points: number[];
}

export interface Format {
  groupSize: number; // 3 ou 4
  advance: number; // quantos avançam por grupo
  group: SetFormat;
  knockout: SetFormat;
  thirdPlace: boolean;
}

export interface Category {
  id: string;
  name: string;
  short: string; // ex.: "Masc B"
  gender: 'M' | 'F' | 'X';
  level: string;
  maxPairs: number;
}

export interface Tournament {
  name: string;
  date: string; // YYYY-MM-DD
  venue: string;
  mapUrl: string;
  courts: number;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  matchDuration: number; // min
  minRest: number; // descanso mínimo entre jogos da mesma dupla (min)
  multiCatBuffer: number; // intervalo mínimo p/ atleta em duas categorias (min)
  woMinutes: number;
  refereeDuty: boolean;
  categories: Category[];
  format: Format;
  fee: number;
  deadline: string; // YYYY-MM-DD
  pixKey: string;
  receiver: string;
}

export interface Athlete {
  id: string;
  code: string; // código pessoal de 4 letras ("Meus jogos")
  name: string;
  age: number;
  phone: string; // só dígitos
  email: string;
  guardianConsent?: boolean;
}

export type PairStatus = 'pendente' | 'pago' | 'isento' | 'cancelado';

export interface Pair {
  id: string;
  categoryId: string;
  athletes: [Athlete, Athlete];
  status: PairStatus;
  registeredAt: number; // epoch ms (relógio simulado)
  paidAt?: number;
  paidVia?: 'pix' | 'manual';
  seeded?: boolean;
}

export type SlotRef =
  | { kind: 'group'; categoryId: string; group: number; pos: number }
  | { kind: 'winner'; matchId: string }
  | { kind: 'loser'; matchId: string };

export type Phase = 'group' | 'ko';

export type MatchStatus = 'agendado' | 'chamado' | 'em_jogo' | 'finalizado' | 'wo';

export interface SetScore {
  a: number;
  b: number;
}

export interface Match {
  id: string;
  number: number; // Jogo N
  categoryId: string;
  phase: Phase;
  group?: number; // índice do grupo
  koRound?: string; // "Semifinal", "Final", "3º lugar", "Quartas"...
  koShort?: string; // "SF1", "F", "3º"
  pairA?: string | null; // fase de grupos: fixo
  pairB?: string | null;
  slotA?: SlotRef;
  slotB?: SlotRef;
  referee?: string | null; // dupla que apita
  court: number; // 1..N
  seq: number; // ordem na quadra
  round: number; // rodada (slot de horário)
  scheduledStart: number; // minutos desde 00:00 do dia do evento
  status: MatchStatus;
  checkInA?: boolean;
  checkInB?: boolean;
  points: Side[]; // histórico ponto a ponto (para Desfazer)
  manualSets?: SetScore[] | null; // "Lançar só placar final" / correção
  woLoser?: Side;
  calledAt?: number; // minutos (dia do evento)
  startedAt?: number;
  finishedAt?: number;
  editedAt?: number;
  editedBy?: string;
}

export interface Draft {
  // por categoria: lista de grupos (ids de duplas)
  groups: Record<string, string[][]>;
}

export interface Clock {
  base: number; // epoch ms simulado
  runningSince: number | null; // epoch ms real quando foi iniciado
}

/** Dados de um torneio (um por evento criado pelo organizador). */
export interface TournamentRec {
  id: string;
  createdAt: number; // epoch ms simulado
  tournament: Tournament;
  published: boolean; // false = rascunho
  pairs: Pair[];
  draft: Draft | null;
  bracketsPublished: boolean;
  matches: Match[];
  courtDelay: Record<number, number>;
  lastChange: number; // epoch ms simulado
  seeded: boolean;
  archived?: boolean; // torneio passado de exemplo (somente leitura)
}

/** Estado raiz persistido: vários torneios + relógio simulado global. */
export interface RootState {
  version: number;
  rev: number;
  tournaments: TournamentRec[];
  activeId: string | null; // torneio selecionado pelo organizador (Atleta/TV seguem)
  clock: Clock;
  tvRotationSec: number;
}

/**
 * Visão de UM torneio (o que as telas e a lógica usam). Montada a partir do
 * RootState por `viewOf` e gravada de volta por `writeBack`.
 */
export interface AppState {
  tid: string;
  version: number;
  rev: number;
  tournament: Tournament | null;
  published: boolean;
  pairs: Pair[];
  draft: Draft | null;
  bracketsPublished: boolean;
  matches: Match[];
  clock: Clock;
  courtDelay: Record<number, number>;
  tvRotationSec: number;
  lastChange: number; // epoch ms simulado
  seeded: boolean;
  archived?: boolean;
}

export type TournamentStatus = 'rascunho' | 'inscricoes' | 'chaves' | 'andamento' | 'finalizado';
