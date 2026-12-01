import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { groupLetter } from '../logic/bracket';
import * as S from '../logic/state';
import { fmtAverage, isDone } from '../logic/standings';
import { fmtClock } from '../logic/time';
import type { AppState, Match, MatchStatus } from '../logic/types';

// ---------------------------------------------------------------- toasts
type ToastItem = { id: number; text: string };
let toastListener: ((t: ToastItem[]) => void) | null = null;
let toasts: ToastItem[] = [];
export function toast(text: string) {
  const id = Date.now() + Math.random();
  toasts = [...toasts, { id, text }];
  toastListener?.(toasts);
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    toastListener?.(toasts);
  }, 2600);
}
export function Toasts() {
  const [list, setList] = useState<ToastItem[]>([]);
  useEffect(() => {
    toastListener = setList;
    return () => {
      toastListener = null;
    };
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="toast">
          {t.text}
        </div>
      ))}
    </div>
  );
}

export async function copyText(text: string, msg = 'Copiado!') {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      /* ignora */
    }
    ta.remove();
  }
  toast(msg);
}

// ---------------------------------------------------------------- modal
export function Modal({
  title,
  onClose,
  children,
  actions,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  // portal no <body>: o diálogo fica acima de gavetas/painéis e cliques nele não chegam a quem o abriu
  return createPortal(
    <div
      className="overlay sheet-mobile"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={wide ? { maxWidth: 640 } : undefined}>
        <h2>{title}</h2>
        {children}
        {actions && <div className="actions">{actions}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- controles
export function Seg<T extends string | number>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: { v: T; l: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button
          type="button"
          key={String(o.v)}
          className={o.v === value ? 'on' : ''}
          role="radio"
          aria-checked={o.v === value}
          onClick={() => !disabled && onChange(o.v)}
          disabled={disabled}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" />
      <span>{label}</span>
    </label>
  );
}

export function Stepper({ value, onChange, min = 0, max = 99, disabled }: { value: number; onChange: (v: number) => void; min?: number; max?: number; disabled?: boolean }) {
  return (
    <div className="stepper">
      <button type="button" aria-label="Diminuir" disabled={disabled || value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        −
      </button>
      <span>{value}</span>
      <button type="button" aria-label="Aumentar" disabled={disabled || value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        +
      </button>
    </div>
  );
}

export function Menu({ label, children, className = 'btn btn-xs' }: { label: ReactNode; children: (close: () => void) => ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  return (
    <div className="menu" ref={ref}>
      <button type="button" className={className} onClick={() => setOpen(!open)} aria-expanded={open}>
        {label}
      </button>
      {open && <div className="menu-pop">{children(() => setOpen(false))}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- estado das partidas
export const STATUS_LABEL: Record<MatchStatus, string> = {
  agendado: 'Agendado',
  chamado: 'Chamado',
  em_jogo: 'Em jogo',
  finalizado: 'Finalizado',
  wo: 'W.O.',
};

export function StatusChip({ status }: { status: MatchStatus }) {
  return (
    <span className={`chip st-${status}`}>
      {status === 'em_jogo' && <span className="livedot" />}
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Fresh({ s }: { s: AppState }) {
  return (
    <span className="fresh">
      <span className="dot" /> Atualizado às {fmtClock(S.nowMs(s))}
    </span>
  );
}

/** Placar compacto: "21–18 · 19–21 · 15–10" ou parcial. */
export function scoreText(s: AppState, m: Match): string {
  if (m.status === 'wo') {
    const loser = m.woLoser === 'A' ? S.sideLabel(s, m, 'A') : S.sideLabel(s, m, 'B');
    return `W.O. (ausente: ${loser})`;
  }
  const sc = S.scoreOf(s, m);
  const parts = sc.sets.map((x) => `${x.a}–${x.b}`);
  if (!isDone(m) && (sc.current.a || sc.current.b || m.status === 'em_jogo')) parts.push(`${sc.current.a}–${sc.current.b}`);
  return parts.join(' · ');
}

// ---------------------------------------------------------------- classificação
export function StandingsTable({ s, catId, g, highlight, compact }: { s: AppState; catId: string; g: number; highlight?: string[]; compact?: boolean }) {
  const rows = S.standingsOf(s, catId, g);
  const adv = s.tournament!.format.advance;
  const complete = S.groupComplete(s, catId, g);
  return (
    <div className="card tight">
      <div className="row between" style={{ marginBottom: 6 }}>
        <h3 className="section-title" style={{ fontSize: 18 }}>
          Grupo {groupLetter(g)}
        </h3>
        {complete ? <span className="chip st-finalizado">Encerrado</span> : <span className="chip st-agendado">Em andamento</span>}
      </div>
      <div className="table-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>#</th>
              <th>Dupla</th>
              <th className="r" title="Jogos">J</th>
              <th className="r" title="Vitórias">V</th>
              <th className="r" title="Derrotas">D</th>
              {!compact && <th className="r" title="Pontos pró">PP</th>}
              {!compact && <th className="r" title="Pontos contra">PC</th>}
              <th className="r" title="Average (pontos pró ÷ contra)">Avg</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={r.pairId}
                className={[i < adv ? 'qual' : '', i === adv - 1 ? 'qual-line' : '', highlight?.includes(r.pairId) ? 'me' : ''].join(' ')}
              >
                <td>{i + 1}º</td>
                <td>{S.pairShort(S.pairById(s, r.pairId))}</td>
                <td className="r">{r.played}</td>
                <td className="r">{r.wins}</td>
                <td className="r">{r.losses}</td>
                {!compact && <td className="r">{r.pf}</td>}
                {!compact && <td className="r">{r.pa}</td>}
                <td className="r">{r.played ? fmtAverage(r.average) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tiny muted" style={{ marginTop: 6 }}>
        Top {adv} avançam · desempate: vitórias, average de pontos, confronto direto
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- chave
export function BracketMatch({ s, m, onOpen }: { s: AppState; m: Match; onOpen?: (m: Match) => void }) {
  const [a, b] = S.matchPairs(s, m);
  const sc = S.scoreOf(s, m);
  const done = isDone(m);
  const est = S.estimates(s).get(m.id);
  const line = (side: 'A' | 'B', pid: string | null) => {
    const win = done && sc.winner === side;
    const sets = sc.sets.map((x) => (side === 'A' ? x.a : x.b));
    if (m.status === 'em_jogo') sets.push(side === 'A' ? sc.current.a : sc.current.b);
    return (
      <div className={`ln ${win ? 'win' : ''} ${pid ? '' : 'ph'}`}>
        <span className="ellipsis">{S.sideLabel(s, m, side)}</span>
        <span className="s">{m.status === 'wo' ? (m.woLoser === side ? 'W.O.' : '') : sets.join(' ')}</span>
      </div>
    );
  };
  return (
    <div className={`bm ${m.status === 'em_jogo' ? 'live' : ''}`} onClick={onOpen ? () => onOpen(m) : undefined} style={onOpen ? { cursor: 'pointer' } : undefined}>
      <div className="meta">
        <span>
          {m.koShort === 'F' ? 'Final' : m.koShort === '3º' ? '3º lugar' : m.koShort} · Jogo {m.number}
        </span>
        <span className="num">
          {m.status === 'em_jogo' ? 'Ao vivo' : done ? 'Final.' : `Q${m.court} · ~${fmtHMsafe(est?.est ?? m.scheduledStart)}`}
        </span>
      </div>
      {line('A', a)}
      {line('B', b)}
    </div>
  );
}

const fmtHMsafe = (v: number) => {
  const h = Math.floor(v / 60);
  const mm = Math.round(v % 60);
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

export function BracketView({ s, catId, onOpen }: { s: AppState; catId: string; onOpen?: (m: Match) => void }) {
  const ko = s.matches.filter((m) => m.categoryId === catId && m.phase === 'ko');
  if (!ko.length) return <div className="empty">Sem mata-mata nesta categoria.</div>;
  const rounds: string[] = [];
  for (const m of ko) if (m.koShort !== '3º' && !rounds.includes(m.koRound!)) rounds.push(m.koRound!);
  const order = ['Oitavas de final', 'Quartas de final', 'Semifinal', 'Final'];
  rounds.sort((x, y) => order.indexOf(x) - order.indexOf(y));
  const third = ko.find((m) => m.koShort === '3º');
  return (
    <div className="bracket-wrap">
      <div className="bracket">
        {rounds.map((r) => (
          <div className="round" key={r}>
            <h4>{r}</h4>
            {ko
              .filter((m) => m.koRound === r)
              .sort((a, b) => (a.koShort ?? '').localeCompare(b.koShort ?? ''))
              .map((m) => (
                <BracketMatch key={m.id} s={s} m={m} onOpen={onOpen} />
              ))}
            {r === 'Final' && third && (
              <>
                <h4 style={{ marginTop: 8 }}>Disputa de 3º lugar</h4>
                <BracketMatch s={s} m={third} onOpen={onOpen} />
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PodiumView({ s, catId }: { s: AppState; catId: string }) {
  const p = S.podium(s, catId);
  if (!p) return null;
  const nm = (id?: string) => S.pairShort(S.pairById(s, id));
  return (
    <div className="podium">
      <div className="p p2">
        <div className="medal">🥈</div>
        <div className="nm">{nm(p.second)}</div>
        <div className="tiny">2º lugar</div>
      </div>
      <div className="p p1">
        <div className="medal">🏆</div>
        <div className="nm">{nm(p.first)}</div>
        <div className="tiny">Campeões</div>
      </div>
      <div className="p p3">
        <div className="medal">🥉</div>
        <div className="nm">{p.third.length ? p.third.map(nm).join(' · ') : 'A definir'}</div>
        <div className="tiny">3º lugar</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- QR de exemplo (não é um QR real)
export function FakeQR({ seed = 'pix' }: { seed?: string }) {
  const n = 25;
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 1000) / 1000;
  };
  const cells: ReactNode[] = [];
  const finder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (finder(x, y)) continue;
      if (rnd() < 0.48) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />);
    }
  const F = ({ x, y }: { x: number; y: number }) => (
    <g>
      <rect x={x} y={y} width={7} height={7} />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} />
    </g>
  );
  return (
    <svg className="fakeqr" viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" role="img" aria-label="QR Code Pix (exemplo estático)">
      <g fill="#111827">
        {cells}
        <F x={0} y={0} />
        <F x={n - 7} y={0} />
        <F x={0} y={n - 7} />
      </g>
    </svg>
  );
}

export const catIndex = (s: AppState, catId: string) => Math.max(0, s.tournament?.categories.findIndex((c) => c.id === catId) ?? 0) % 5;

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="14" fill="#F97316" />
      <path d="M4 14c8-4 16-4 24 2M10 4c2 8 8 14 18 16M16 30c0-8 4-14 12-18" stroke="#fff" strokeWidth="2" fill="none" />
    </svg>
  );
}

