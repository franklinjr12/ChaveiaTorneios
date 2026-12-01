import { useEffect, useMemo, useRef, useState } from 'react';
import { BracketView, catIndex, Menu, PodiumView, scoreText, Seg, StandingsTable, StatusChip, Switch, toast } from '../components/ui';
import { groupLetter } from '../logic/bracket';
import { shownDelay, type Estimate } from '../logic/estimate';
import { personKey } from '../logic/schedule';
import * as S from '../logic/state';
import { isDone } from '../logic/standings';
import { fmtHM } from '../logic/time';
import type { AppState, Match, Side } from '../logic/types';
import { navigate, publicUrl, P } from '../router';
import { updateT, useLocalPref } from '../store';

export function D9Dia({ s }: { s: AppState }) {
  const t = s.tournament!;
  const est = S.estimates(s);
  const [hideDone, setHideDone] = useLocalPref('d9-hide-done', false);
  const [court, setCourt] = useState(0);
  const cats = t.categories.filter((c) => S.groupsOf(s, c.id).length);
  const [cat, setCat] = useState(cats[0]?.id ?? '');
  const total = s.matches.length;
  const finished = s.matches.filter(isDone).length;
  const now = S.nowMin(s);

  // aviso quando um grupo termina (chave se preenche sozinha)
  const prevDone = useRef<Set<string> | null>(null);
  useEffect(() => {
    const cur = new Set<string>();
    for (const c of t.categories) S.groupsOf(s, c.id).forEach((_, g) => S.groupComplete(s, c.id, g) && cur.add(`${c.id}:${g}`));
    if (prevDone.current) {
      const fresh = [...cur].filter((k) => !prevDone.current!.has(k));
      if (fresh.length === 1) {
        const [cid, g] = fresh[0].split(':');
        toast(`${S.catById(s, cid)?.short} · Grupo ${groupLetter(+g)} encerrado — chave atualizada`);
      } else if (fresh.length > 1) toast(`${fresh.length} grupos encerrados — chaves atualizadas`);
    }
    prevDone.current = cur;
  }, [s, t.categories]);

  const conflicts = useMemo(() => findConflicts(s, est), [s, est]);
  const courts = S.courtsList(s).filter((c) => !court || c === court);

  return (
    <div className="page" style={{ maxWidth: 1400 }}>
      <div className="page-head">
        <div>
          <div className="crumb">Organizador › D9</div>
          <h1>Dia do evento</h1>
          <div className="small muted">
            {t.name} · relógio do demo {fmtHM(Math.max(0, now))}
          </div>
        </div>
        <div className="row wrap">
          <button className="btn" onClick={() => navigate(P.pub(s.tid) + '/ao-vivo')}>
            Página do evento
          </button>
          <button className="btn btn-dark" onClick={() => window.open(publicUrl(P.tv(s.tid)), 'chaveia-tv')}>
            📺 Abrir TV
          </button>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="k">Jogos finalizados</div>
          <div className="v">
            {finished}/{total}
          </div>
          <div className="progress" style={{ marginTop: 6 }}>
            <i style={{ width: `${total ? (finished / total) * 100 : 0}%` }} />
          </div>
        </div>
        {S.courtsList(s).map((c) => {
          const r = S.currentRound(s, c);
          const head = s.matches.filter((m) => m.court === c && !isDone(m) && m.status !== 'em_jogo').sort((a, b) => a.seq - b.seq)[0];
          const d = shownDelay(est.get(head?.id ?? '')?.delay ?? 0);
          return (
            <div className="kpi" key={c}>
              <div className="k">Quadra {c}</div>
              <div className="v" style={{ fontSize: 24 }}>
                {r ? `Rodada ${r}` : 'Encerrada'}
              </div>
              <span className={`chip ${d ? 'st-atrasado' : 'st-finalizado'}`}>{d ? `+${d} min atraso` : 'No horário'}</span>
            </div>
          );
        })}
      </div>

      {conflicts.length > 0 && (
        <div className="banner danger" style={{ marginTop: 12 }}>
          ⚠️ Conflito de atleta em duas quadras:{' '}
          {conflicts.map((c) => `${c.name} (Jogos ${c.a} e ${c.b})`).join(' · ')} — use "Mover quadra" ou "Trocar ordem".
        </div>
      )}

      <div className="row wrap between" style={{ margin: '16px 0 10px' }}>
        <Seg
          value={court}
          options={[{ v: 0, l: 'Todas as quadras' }, ...S.courtsList(s).map((c) => ({ v: c, l: `Quadra ${c}` }))]}
          onChange={setCourt}
        />
        <Switch checked={hideDone} onChange={setHideDone} label="Ocultar finalizados" />
      </div>

      <div className="board-wrap">
        <div className={`board ${courts.length === 1 ? 'single' : ''}`}>
          {courts.map((c) => {
            const q = s.matches.filter((m) => m.court === c).sort((a, b) => a.seq - b.seq);
            const visible = q.filter((m) => !hideDone || !isDone(m));
            const delay = s.courtDelay[c] ?? 0;
            return (
              <div className="courtcol" key={c}>
                <header>
                  <h3>Quadra {c}</h3>
                  <div className="row">
                    {delay > 0 && (
                      <>
                        <span className="chip st-atrasado">+{delay} min</span>
                        <button className="btn btn-xs btn-ghost" onClick={() => updateT(s.tid, (d) => S.clearDelay(d, c))} title="Zerar atraso informado">
                          zerar
                        </button>
                      </>
                    )}
                    <span className="tiny muted">{q.filter(isDone).length}/{q.length}</span>
                  </div>
                </header>
                {visible.map((m) => (
                  <MatchCard key={m.id} s={s} m={m} e={est.get(m.id)} queue={q} />
                ))}
                {!visible.length && <div className="empty small">Sem jogos.</div>}
              </div>
            );
          })}
        </div>
      </div>

      <div className="stack" style={{ marginTop: 24 }}>
        <div className="row between wrap">
          <h2 className="section-title">Classificação e chaves</h2>
          {cats.length > 1 && <Seg value={cat} options={cats.map((c) => ({ v: c.id, l: c.short }))} onChange={setCat} />}
        </div>
        {S.podium(s, cat) && (
          <div className="card" style={{ maxWidth: 520 }}>
            <h3 className="section-title" style={{ marginBottom: 8 }}>
              Pódio · {S.catById(s, cat)?.name}
            </h3>
            <PodiumView s={s} catId={cat} />
          </div>
        )}
        <div className="grid2">
          {S.groupsOf(s, cat).map((_, g) => (
            <StandingsTable key={g} s={s} catId={cat} g={g} />
          ))}
        </div>
        <div className="card tight">
          <BracketView s={s} catId={cat} onOpen={(m) => S.matchReady(s, m) && navigate(P.org(s.tid) + 'partida/' + m.id)} />
        </div>
      </div>
    </div>
  );
}

function MatchCard({ s, m, e, queue }: { s: AppState; m: Match; e?: Estimate; queue: Match[] }) {
  const t = s.tournament!;
  const ready = S.matchReady(s, m);
  const done = isDone(m);
  const sc = S.scoreOf(s, m);
  const delay = shownDelay(e?.delay ?? 0);
  const now = S.nowMin(s);
  const idx = queue.indexOf(m);
  const prev = queue[idx - 1];
  const next = queue[idx + 1];
  const movable = (o?: Match) => !!o && !isDone(o) && o.status !== 'em_jogo' && !done && m.status !== 'em_jogo';
  const woAvail =
    !done && m.status !== 'em_jogo' && ready && now >= (m.calledAt ?? e?.est ?? m.scheduledStart) + t.woMinutes && !(m.checkInA && m.checkInB);
  const cat = S.catById(s, m.categoryId);

  const team = (side: Side) => {
    const [a, b] = S.matchPairs(s, m);
    const pid = side === 'A' ? a : b;
    const checked = side === 'A' ? m.checkInA : m.checkInB;
    const win = done && sc.winner === side;
    return (
      <>
        <div className={`team ${win ? 'win' : ''} ${pid ? '' : 'ph'}`}>
          {pid && !done && m.status !== 'em_jogo' && (
            <button
              className={`ci ${checked ? 'on' : ''}`}
              onClick={() => updateT(s.tid, (d) => S.toggleCheckIn(d, m.id, side))}
              title="Check-in (dupla presente)"
              aria-pressed={!!checked}
            >
              {checked ? '✓ presente' : 'check-in'}
            </button>
          )}
          <span className="ellipsis">{S.sideLabel(s, m, side)}</span>
          {win && <span aria-label="vencedor">🏅</span>}
        </div>
        <div className="sc">
          {done || m.status === 'em_jogo'
            ? m.status === 'wo'
              ? m.woLoser === side
                ? 'W.O.'
                : ''
              : m.status === 'em_jogo'
                ? (side === 'A' ? sc.current.a : sc.current.b)
                : side === 'A'
                  ? sc.setsWonA
                  : sc.setsWonB
            : ''}
        </div>
      </>
    );
  };

  return (
    <div className={`mcard s-${m.status}`}>
      <div className="row between">
        <div className="row" style={{ gap: 6 }}>
          <b className="num" style={{ fontSize: 17 }}>
            {done ? fmtHM(m.scheduledStart) : `~${fmtHM(e?.est ?? m.scheduledStart)}`}
          </b>
          {delay > 0 && !done && <span className="chip st-atrasado">+{delay}</span>}
          <span className="tiny muted">Jogo {m.number}</span>
        </div>
        <StatusChip status={m.status} />
      </div>
      <div className="tiny muted row" style={{ gap: 6, marginTop: 2 }}>
        <span className={`catdot cat-${catIndex(s, m.categoryId)}`} />
        {cat?.short} · {S.phaseLabel(m)} · R{m.round}
        {delay > 0 && !done && <span>· previsto {fmtHM(m.scheduledStart)}</span>}
      </div>
      <div className="teams">
        {team('A')}
        {team('B')}
      </div>
      {(done || (m.status === 'em_jogo' && sc.sets.length > 0)) && <div className="tiny num muted" style={{ marginBottom: 6 }}>{scoreText(s, m)}</div>}
      {m.referee && !done && <div className="tiny muted" style={{ marginBottom: 6 }}>🟨 Arbitragem: {S.pairShort(S.pairById(s, m.referee))}</div>}
      {m.editedAt != null && (
        <div className="tiny" style={{ color: '#9a3412', marginBottom: 6 }}>
          ✎ Alterado por {m.editedBy} às {fmtHM(m.editedAt)}
        </div>
      )}
      {woAvail && <div className="chip st-atrasado" style={{ marginBottom: 6 }}>Sem check-in há {t.woMinutes}+ min — W.O. disponível</div>}
      <div className="acts">
        {!done && m.status === 'agendado' && (
          <button className="btn btn-xs btn-primary" disabled={!ready} onClick={() => { updateT(s.tid, (d) => S.callMatch(d, m.id)); toast(`Jogo ${m.number} chamado na Quadra ${m.court}`); }}>
            📣 Chamar
          </button>
        )}
        {!done && (
          <button className={`btn btn-xs ${m.status === 'em_jogo' || m.status === 'chamado' ? 'btn-dark' : ''}`} disabled={!ready} onClick={() => navigate(P.org(s.tid) + 'partida/' + m.id)}>
            {m.status === 'em_jogo' ? 'Placar' : 'Abrir partida'}
          </button>
        )}
        {done && (
          <button className="btn btn-xs" onClick={() => navigate(P.org(s.tid) + 'partida/' + m.id)}>
            Ver / corrigir placar
          </button>
        )}
        {!ready && !done && <span className="tiny muted">Aguardando definição</span>}
        {!done && (
          <Menu label="⋯ Mais">
            {(close) => (
              <>
                <div className="lbl">Mover para quadra</div>
                {S.courtsList(s)
                  .filter((c) => c !== m.court)
                  .map((c) => (
                    <button
                      key={c}
                      disabled={m.status === 'em_jogo'}
                      onClick={() => {
                        updateT(s.tid, (d) => S.moveToCourt(d, m.id, c));
                        toast(`Jogo ${m.number} movido para a Quadra ${c}`);
                        close();
                      }}
                    >
                      → Quadra {c}
                    </button>
                  ))}
                <div className="sep" />
                <div className="lbl">Trocar ordem</div>
                <button disabled={!movable(prev)} onClick={() => { updateT(s.tid, (d) => S.swapOrder(d, m.id, -1)); close(); }}>
                  ↑ Trocar com o jogo anterior
                </button>
                <button disabled={!movable(next)} onClick={() => { updateT(s.tid, (d) => S.swapOrder(d, m.id, 1)); close(); }}>
                  ↓ Trocar com o jogo seguinte
                </button>
                <div className="sep" />
                <div className="lbl">W.O. (placar padrão)</div>
                {(['A', 'B'] as Side[]).map((side) => (
                  <button
                    key={side}
                    disabled={!ready || m.status === 'em_jogo'}
                    onClick={() => {
                      updateT(s.tid, (d) => S.declareWO(d, m.id, side));
                      toast(`W.O.: ${S.sideLabel(s, m, side)} ausente`);
                      close();
                    }}
                  >
                    Ausente: {S.sideLabel(s, m, side)}
                  </button>
                ))}
              </>
            )}
          </Menu>
        )}
      </div>
    </div>
  );
}

function findConflicts(s: AppState, est: Map<string, Estimate>) {
  const dur = s.tournament!.matchDuration;
  const open = s.matches.filter((m) => !isDone(m) && S.matchReady(s, m));
  const out: { name: string; a: number; b: number }[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < open.length; i++)
    for (let j = i + 1; j < open.length; j++) {
      const x = open[i];
      const y = open[j];
      const ex = est.get(x.id)?.est ?? x.scheduledStart;
      const ey = est.get(y.id)?.est ?? y.scheduledStart;
      if (Math.abs(ex - ey) >= dur) continue;
      const px = S.matchPairs(s, x).flatMap((id) => S.pairById(s, id)?.athletes ?? []);
      const py = new Set(S.matchPairs(s, y).flatMap((id) => (S.pairById(s, id)?.athletes ?? []).map(personKey)));
      for (const a of px) {
        const k = personKey(a);
        if (py.has(k) && !seen.has(k + x.id + y.id)) {
          seen.add(k + x.id + y.id);
          out.push({ name: a.name, a: x.number, b: y.number });
        }
      }
    }
  return out;
}
