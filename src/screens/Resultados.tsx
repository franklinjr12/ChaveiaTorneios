import { useState } from 'react';
import { BracketView, PodiumView, Seg, StandingsTable } from '../components/ui';
import * as S from '../logic/state';
import { isDone } from '../logic/standings';
import { fmtDateLong, fmtHM, fmtMoney } from '../logic/time';
import type { AppState } from '../logic/types';
import { navigate, P } from '../router';

/** Resultados de um torneio finalizado (somente leitura). */
export function Resultados({ s }: { s: AppState }) {
  const t = s.tournament!;
  const cats = t.categories.filter((c) => S.groupsOf(s, c.id).length);
  const [cat, setCat] = useState(cats[0]?.id ?? '');
  const f = S.finance(s);
  const done = s.matches.filter(isDone);
  const last = Math.max(0, ...done.map((m) => m.finishedAt ?? 0));
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="crumb">Organizador › Resultados</div>
          <h1>Resultados</h1>
          <div className="small muted">
            {t.name} · {fmtDateLong(t.date)} · torneio finalizado{S.isReadOnly(s) ? ' (somente leitura)' : ''}
          </div>
        </div>
        <button className="btn" onClick={() => navigate(P.pub(s.tid))}>
          Página pública
        </button>
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="k">Duplas</div>
          <div className="v">{f.confirmed}</div>
        </div>
        <div className="kpi">
          <div className="k">Jogos disputados</div>
          <div className="v">{done.length}</div>
        </div>
        <div className="kpi">
          <div className="k">Último jogo terminou</div>
          <div className="v">{last ? fmtHM(last) : '—'}</div>
        </div>
        <div className="kpi">
          <div className="k">Total arrecadado</div>
          <div className="v green">{fmtMoney(f.collected)}</div>
        </div>
      </div>

      <div className="grid2" style={{ marginTop: 16 }}>
        {cats.map((c) => (
          <div key={c.id} className="card">
            <h3 className="section-title" style={{ marginBottom: 8 }}>
              Pódio · {c.name}
            </h3>
            <PodiumView s={s} catId={c.id} />
          </div>
        ))}
      </div>

      <div className="stack" style={{ marginTop: 24 }}>
        <div className="row between wrap">
          <h2 className="section-title">Classificação e chaves</h2>
          {cats.length > 1 && <Seg value={cat} options={cats.map((c) => ({ v: c.id, l: c.short }))} onChange={setCat} />}
        </div>
        <div className="grid2">
          {S.groupsOf(s, cat).map((_, g) => (
            <StandingsTable key={g} s={s} catId={cat} g={g} />
          ))}
        </div>
        <div className="card tight">
          <BracketView s={s} catId={cat} />
        </div>
      </div>
    </div>
  );
}
