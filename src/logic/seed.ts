import { dayStart, pad2, toISODate } from './time';
import type { Athlete, Pair, PairStatus, Tournament } from './types';

/** Gerador pseudoaleatório determinístico (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export function makeCode(rnd: () => number, taken: Set<string>): string {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += LETTERS[Math.floor(rnd() * LETTERS.length)];
    if (!taken.has(c)) {
      taken.add(c);
      return c;
    }
  }
}

export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;

/** Próximo sábado com pelo menos 10 dias de antecedência. */
export function defaultEventDate(realNow = Date.now()): string {
  const d = new Date(realNow);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + 10);
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
  return toISODate(d.getTime());
}

export function presetTournament(realNow = Date.now()): Tournament {
  const date = defaultEventDate(realNow);
  const dl = new Date(dayStart(date));
  dl.setDate(dl.getDate() - 2);
  return {
    name: 'Copa Areia Curitiba',
    date,
    venue: 'Arena Areia Fina — Rua das Dunas, 1200, Curitiba - PR (fictícia)',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Curitiba%20PR',
    courts: 3,
    startTime: '08:00',
    endTime: '18:00',
    matchDuration: 25,
    minRest: 20,
    multiCatBuffer: 15,
    woMinutes: 15,
    refereeDuty: true,
    categories: [
      { id: 'mb', name: 'Masculino B', short: 'Masc B', gender: 'M', level: 'B', maxPairs: 8 },
      { id: 'fb', name: 'Feminino B', short: 'Fem B', gender: 'F', level: 'B', maxPairs: 8 },
      { id: 'mx', name: 'Misto', short: 'Misto', gender: 'X', level: 'B', maxPairs: 4 },
    ],
    format: {
      groupSize: 4,
      advance: 2,
      group: { sets: 1, points: [18] },
      knockout: { sets: 3, points: [21, 21, 15] },
      thirdPlace: true,
    },
    fee: 120,
    deadline: toISODate(dl.getTime()),
    pixKey: 'copaareia@exemplo.com.br',
    receiver: 'Carlos Mendes — Organizador (fictício)',
  };
}

type SeedAthlete = [name: string, age: number, phone: string];
type SeedPair = [cat: string, a: SeedAthlete, b: SeedAthlete, status: PairStatus];

const RAFAEL: SeedAthlete = ['Rafael Moreira', 29, '41991234501'];

export const SEED_PAIRS: SeedPair[] = [
  ['mb', RAFAEL, ['Bruno Kowalski', 31, '41991234502'], 'pago'],
  ['mb', ['Thiago Nascimento', 27, '41991234503'], ['Gustavo Ribeiro', 26, '41991234504'], 'pago'],
  ['mb', ['Marcelo Wisniewski', 34, '41991234505'], ['André Santos', 33, '41991234506'], 'pago'],
  ['mb', ['Felipe Carvalho', 24, '41991234507'], ['Leonardo Prado', 25, '41991234508'], 'pendente'],
  ['mb', ['Rodrigo Teixeira', 38, '41991234509'], ['Vinícius Lopes', 36, '41991234510'], 'pago'],
  ['mb', ['Eduardo Martins', 30, '41991234511'], ['Caio Fernandes', 28, '41991234512'], 'pago'],
  ['mb', ['Pedro Henrique Costa', 19, '41991234513'], ['João Vitor Batista', 17, '41991234514'], 'pago'],
  ['fb', ['Juliana Andrade', 28, '41991234521'], ['Camila Rocha', 27, '41991234522'], 'pago'],
  ['fb', ['Fernanda Lima', 32, '41991234523'], ['Patrícia Gomes', 35, '41991234524'], 'pago'],
  ['fb', ['Beatriz Souza', 22, '41991234525'], ['Larissa Mendes', 23, '41991234526'], 'pendente'],
  ['fb', ['Amanda Pereira', 29, '41991234527'], ['Carolina Dias', 30, '41991234528'], 'pago'],
  ['fb', ['Gabriela Nunes', 26, '41991234529'], ['Mariana Kloss', 25, '41991234530'], 'pago'],
  ['fb', ['Letícia Barbosa', 33, '41991234531'], ['Renata Cardoso', 34, '41991234532'], 'pendente'],
  ['fb', ['Aline Fonseca', 37, '41991234533'], ['Vanessa Machado', 39, '41991234534'], 'pago'],
  ['fb', ['Tatiane Correia', 24, '41991234535'], ['Bianca Moraes', 21, '41991234536'], 'pago'],
  // Misto (opcional): Rafael Moreira também joga o Masculino B
  ['mx', RAFAEL, ['Daniela Vieira', 27, '41991234541'], 'pago'],
  ['mx', ['Sérgio Kubiak', 41, '41991234542'], ['Priscila Ramos', 38, '41991234543'], 'pago'],
  ['mx', ['Fábio Mendonça', 35, '41991234544'], ['Natália Freitas', 31, '41991234545'], 'pago'],
  ['mx', ['Ricardo Alves', 44, '41991234546'], ['Simone Castro', 42, '41991234547'], 'pago'],
];

export const emailFor = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .filter((_, i, arr) => i === 0 || i === arr.length - 1)
    .join('.') + '@exemplo.com.br';

/** As 15 duplas de 7.4 (+4 do Misto opcional). */
export function seedPairs(nowMs: number, takenCodes: Set<string>, validCats: Set<string>): Pair[] {
  const rnd = rng(20261130);
  const out: Pair[] = [];
  SEED_PAIRS.forEach(([cat, a, b, status], i) => {
    if (!validCats.has(cat)) return;
    const mk = (s: SeedAthlete, k: number): Athlete => ({
      id: `seed_a${i}_${k}`,
      code: makeCode(rnd, takenCodes),
      name: s[0],
      age: s[1],
      phone: s[2],
      email: emailFor(s[0]),
      guardianConsent: s[1] < 18 ? true : undefined,
    });
    // inscrições espalhadas nos últimos dias
    const registeredAt = nowMs - (SEED_PAIRS.length - i) * 5.5 * 3600_000 - Math.floor(rnd() * 50) * 60_000;
    out.push({
      id: `seed_p${pad2(i)}`,
      categoryId: cat,
      athletes: [mk(a, 0), mk(b, 1)],
      status,
      registeredAt,
      paidAt: status === 'pago' ? registeredAt + 20 * 60_000 : undefined,
      paidVia: status === 'pago' ? 'pix' : undefined,
      seeded: true,
    });
  });
  return out;
}

/** Dados de exemplo para "Preencher exemplo" no formulário de inscrição. */
export const SAMPLE_REGISTRATION = [
  { name: 'Lucas Ferreira', age: '27', phone: '(41) 99876-5401', email: 'lucas.ferreira@exemplo.com.br' },
  { name: 'Diego Almeida', age: '29', phone: '(41) 99876-5402', email: 'diego.almeida@exemplo.com.br' },
];
