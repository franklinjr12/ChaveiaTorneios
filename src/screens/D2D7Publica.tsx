import { useMemo, useState } from 'react';
import { BracketView, catIndex, Fresh, PodiumView, scoreText, Seg, StandingsTable, StatusChip } from '../components/ui';
import { shownDelay } from '../logic/estimate';
import * as S from '../logic/state';
import { isDone } from '../logic/standings';
import { fmtDateBR, fmtDateLong, fmtHM, fmtMoney } from '../logic/time';
import type { AppState, Match } from '../logic/types';
import { navigate, P } from '../router';

export function D2D7Publica({ s, tab }: { s: AppState; tab?: string }) {
  const t = s.tournament;
  if (!t || !s.published)
    return (
      <div className="m-page">
        <div className="empty">
          <div style={{ fontSize: 40 }}>🏐</div>
          <p>{t ? `"${t.name}" ainda não foi publicado.` : 'Nenhum torneio publicado ainda.'}</p>
          <button className="btn btn-primary" onClick={() => navigate('/org')}>
            Ver torneios (Organizador)
          </button>
        </div>
      </div>
    );
  return (
    <div className="m-page stack">
      <div className="hero">
        <div className="small" style={{ opacity: 0.9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {S.tournamentStatus(s) === 'finalizado' ? 'Torneio finalizado · resultados' : s.bracketsPublished ? 'Página do evento' : 'Inscrições abertas'}
        </div>
        <h1>{t.name}</h1>
        <div className="meta">
          <span className="pill">📅 {fmtDateLong(t.date)}</span>
          <a className="pill" href={t.mapUrl} target="_blank" rel="noreferrer">
            📍 {t.venue.split('—')[0].trim()}
          </a>
          <span className="pill">
            ⏰ {t.startTime}–{t.endTime} · {t.courts} quadras
          </span>
          {!s.bracketsPublished && <span className="pill">{fmtMoney(t.fee)} / dupla</span>}
        </div>
      </div>
      <div className="row between wrap">
        <Fresh s={s} />
        <a className="small" href={t.mapUrl} target="_blank" rel="noreferrer">
          Ver no mapa
        </a>
      </div>
      {s.bracketsPublished ? <EventPage s={s} tab={tab} /> : <PreBracket s={s} />}
    </div>
  );
}

// ---------------------------------------------------------------- D2
function PreBracket({ s }: { s: AppState }) {
  const t = s.tournament!;
  return (
    <>
      <div className="card tight small">
        <div className="row between">
          <span className="muted">Valor da inscrição</span>
          <b className="num">{fmtMoney(t.fee)} por dupla</b>
        </div>
        <div className="row between" style={{ marginTop: 4 }}>
          <span className="muted">Inscrições até</span>
          <b className="num">{fmtDateBR(t.deadline)}</b>
        </div>
        <div className="muted tiny" style={{ marginTop: 6 }}>
          {t.venue}
        </div>
      </div>
      <h2 className="section-title">Categorias</h2>
      {t.categories.map((c) => {
        const n = S.activePairs(s, c.id).length;
        const conf = S.confirmedPairs(s, c.id);
        const st = S.registrationState(s, c);
        return (
          <div className="card" key={c.id}>
            <div className="row between">
              <h3 style={{ fontSize: 19 }} className="display">
                <span className={`catdot cat-${catIndex(s, c.id)}`} /> {c.name}
              </h3>
              <span className="small bold num">
                {n} de {c.maxPairs} vagas
              </span>
            </div>
            <div className={`capbar ${n >= c.maxPairs ? 'full' : ''}`}>
              <i style={{ width: `${Math.min(100, (n / c.maxPairs) * 100)}%` }} />
            </div>
            <div className="tiny muted">
              {n} de {c.maxPairs} vagas preenchidas · {conf.length} confirmada{conf.length === 1 ? '' : 's'}
            </div>
            <button
              className="btn btn-primary btn-block"
              style={{ marginTop: 10 }}
              disabled={st !== 'aberta'}
              onClick={() => navigate(P.pub(s.tid) + '/inscricao/' + c.id)}
            >
              {st === 'aberta' ? 'Inscrever dupla' : st === 'esgotada' ? 'Vagas esgotadas' : 'Inscrições encerradas'}
            </button>
            <details className="collapse" style={{ marginTop: 8 }}>
              <summary>Duplas confirmadas ({conf.length})</summary>
              {conf.length ? (
                <ul className="small" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {conf.map((p) => (
                    <li key={p.id}>{S.pairFull(p)}</li>
                  ))}
                </ul>
              ) : (
                <p className="small muted">Nenhuma dupla confirmada ainda.</p>
              )}
            </details>
          </div>
        );
      })}
      <div className="card tight">
        <div className="small bold" style={{ marginBottom: 6 }}>
          Já se inscreveu? Encontre seus jogos
        </div>
        <FindMe s={s} />
      </div>
    </>
  );
}

// ---------------------------------------------------------------- busca "Encontre seus jogos"
export function FindMe({ s, autoFocus }: { s: AppState; autoFocus?: boolean }) {
  const [q, setQ] = useState('');
  const res = useMemo(() => S.searchAthletes(s, q), [s, q]);
  return (
    <div className="searchbox">
      <span className="ico" aria-hidden>
        🔎
      </span>
      <input
        className="input"
        placeholder="Seu nome ou telefone"
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Encontre seus jogos: busque por nome ou telefone"
      />
      {q.trim().length >= 2 && (
        <div className="results">
          {res.length ? (
            res.map((r) => (
              <button key={r.key} onClick={() => navigate(P.mj(s.tid) + r.code)}>
                <span>
                  <b>{r.name}</b>
                  <span className="tiny muted" style={{ display: 'block' }}>
                    {r.cats.join(' · ')}
                  </span>
                </span>
                <span className="chip st-info">Meus jogos →</span>
              </button>
            ))
          ) : (
            <div className="small muted" style={{ padding: 12 }}>
              Nenhum atleta encontrado.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- D7
const TABS = [
  { v: 'ao-vivo', l: 'Ao vivo' },
  { v: 'jogos', l: 'Jogos' },
  { v: 'grupos', l: 'Grupos' },
  { v: 'chaves', l: 'Chaves' },
];

function EventPage({ s, tab }: { s: AppState; tab?: string }) {
  const cur = TABS.some((x) => x.v === tab) ? tab! : 'ao-vivo';
  const cats = s.tournament!.categories.filter((c) => S.groupsOf(s, c.id).length);
  const [cat, setCat] = useState(cats[0]?.id ?? '');
  return (
    <>
      <div className="card tight" style={{ borderColor: '#fdba74', background: '#fff7ed' }}>
        <div className="display bold" style={{ fontSize: 20, marginBottom: 6 }}>
          Encontre seus jogos
        </div>
        <FindMe s={s} />
      </div>
      <div className="tabs" role="tablist">
        {TABS.map((x) => (
          <button key={x.v} role="tab" aria-selected={cur === x.v} className={cur === x.v ? 'on' : ''} onClick={() => navigate(P.pub(s.tid) + '/' + x.v)}>
            {x.l}
            {x.v === 'ao-vivo' && s.matches.some((m) => m.status === 'em_jogo') && (
              <>
                {' '}
                <span className="livedot" />
              </>
            )}
          </button>
        ))}
      </div>
      {cur === 'ao-vivo' && <LiveTab s={s} />}
      {cur === 'jogos' && <GamesTab s={s} />}
      {(cur === 'grupos' || cur === 'chaves') && cats.length > 1 && (
        <div style={{ overflowX: 'auto' }}>
          <Seg value={cat} options={cats.map((c) => ({ v: c.id, l: c.short }))} onChange={setCat} />
        </div>
      )}
      {cur === 'grupos' &&
        S.groupsOf(s, cat).map((_, g) => <StandingsTable key={g} s={s} catId={cat} g={g} compact />)}
      {cur === 'chaves' && (
        <>
          {S.podium(s, cat) && (
            <div className="card">
              <h3 className="section-title" style={{ marginBottom: 8 }}>
                Pódio · {S.catById(s, cat)?.name}
              </h3>
              <PodiumView s={s} catId={cat} />
            </div>
          )}
          <div className="card tight">
            <BracketView s={s} catId={cat} />
          </div>
          <p className="tiny muted">As vagas "1º Grupo A" se preenchem sozinhas quando o grupo termina.</p>
        </>
      )}
    </>
  );
}

export function LiveCourtCard({ s, court }: { s: AppState; court: number }) {
  const est = S.estimates(s);
  const q = s.matches.filter((m) => m.court === court && !isDone(m)).sort((a, b) => a.seq - b.seq);
  const live = q.find((m) => m.status === 'em_jogo') ?? q.find((m) => m.status === 'chamado');
  const next = q.filter((m) => m !== live).slice(0, 2);
  const delay = shownDelay(est.get(next[0]?.id ?? '')?.delay ?? 0);
  return (
    <div className="livecard">
      <div className="row between" style={{ marginBottom: 6 }}>
        <b className="display" style={{ fontSize: 22 }}>
          Quadra {court}
        </b>
        {live ? <StatusChip status={live.status} /> : <span className="chip st-agendado">Livre</span>}
      </div>
      {live ? <ScoreLines s={s} m={live} /> : <div className="small muted">Nenhum jogo em andamento.</div>}
      {next.length > 0 && (
        <div className="tiny" style={{ marginTop: 8, borderTop: '1px solid #f1f5f9', paddingTop: 6 }}>
          <b>A seguir:</b>{' '}
          {next.map((m, i) => (
            <span key={m.id}>
              {i > 0 && ' · '}~{fmtHM(est.get(m.id)?.est ?? m.scheduledStart)} {S.sideLabel(s, m, 'A')} x {S.sideLabel(s, m, 'B')}
            </span>
          ))}
          {delay > 0 && <span className="chip st-atrasado" style={{ marginLeft: 6 }}>atrasado ~{delay} min</span>}
        </div>
      )}
    </div>
  );
}

export function ScoreLines({ s, m }: { s: AppState; m: Match }) {
  const sc = S.scoreOf(s, m);
  const c = S.catById(s, m.categoryId);
  return (
    <>
      <div className="tiny muted" style={{ marginBottom: 4 }}>
        Jogo {m.number} · {c?.short} · {S.phaseLabel(m)} · Set {Math.min(sc.setIndex + 1, S.formatFor(s, m).sets)}
      </div>
      <div className="scoreline">
        <span className="ellipsis">
          {S.sideLabel(s, m, 'A')} <span className="muted tiny">({sc.setsWonA} sets)</span>
        </span>
        <span className="pts">{sc.current.a}</span>
        <span className="ellipsis">
          {S.sideLabel(s, m, 'B')} <span className="muted tiny">({sc.setsWonB} sets)</span>
        </span>
        <span className="pts">{sc.current.b}</span>
      </div>
      {sc.sets.length > 0 && <div className="tiny muted">Sets: {sc.sets.map((x) => `${x.a}–${x.b}`).join(' · ')}</div>}
    </>
  );
}

function LiveTab({ s }: { s: AppState }) {
  return (
    <div className="stack">
      {S.courtsList(s).map((c) => (
        <LiveCourtCard key={c} s={s} court={c} />
      ))}
      {s.tournament!.categories.map((c) =>
        S.podium(s, c.id) ? (
          <div className="card" key={c.id}>
            <h3 className="section-title" style={{ marginBottom: 8 }}>
              Pódio · {c.name}
            </h3>
            <PodiumView s={s} catId={c.id} />
          </div>
        ) : null,
      )}
    </div>
  );
}

function GamesTab({ s }: { s: AppState }) {
  const [cat, setCat] = useState('');
  const [court, setCourt] = useState(0);
  const est = S.estimates(s);
  const list = s.matches
    .filter((m) => (!cat || m.categoryId === cat) && (!court || m.court === court))
    .sort((a, b) => a.scheduledStart - b.scheduledStart || a.court - b.court);
  return (
    <>
      <div className="row">
        <select className="input" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filtrar categoria">
          <option value="">Todas as categorias</option>
          {s.tournament!.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select className="input" style={{ maxWidth: 140 }} value={court} onChange={(e) => setCourt(+e.target.value)} aria-label="Filtrar quadra">
          <option value={0}>Todas quadras</option>
          {S.courtsList(s).map((c) => (
            <option key={c} value={c}>
              Quadra {c}
            </option>
          ))}
        </select>
      </div>
      <div className="card tight">
        {list.map((m) => {
          const e = est.get(m.id);
          const d = shownDelay(e?.delay ?? 0);
          return (
            <div key={m.id} className="mylist">
              <div className="it">
                <div>
                  <div className="t">{fmtHM(isDone(m) ? m.scheduledStart : e?.est ?? m.scheduledStart)}</div>
                  <div className="tiny muted">Q{m.court}</div>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="small bold ellipsis">
                    {S.sideLabel(s, m, 'A')} x {S.sideLabel(s, m, 'B')}
                  </div>
                  <div className="tiny muted ellipsis">
                    Jogo {m.number} · {S.catById(s, m.categoryId)?.short} · {S.phaseLabel(m)}
                    {d > 0 && !isDone(m) && <span style={{ color: '#be123c' }}> · atrasado ~{d} min</span>}
                  </div>
                  {(isDone(m) || m.status === 'em_jogo') && <div className="tiny num">{scoreText(s, m)}</div>}
                </div>
                <StatusChip status={m.status} />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
