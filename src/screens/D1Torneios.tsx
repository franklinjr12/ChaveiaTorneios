import * as S from '../logic/state';
import { fmtDateLong, fmtMoney } from '../logic/time';
import type { AppState, Match, RootState } from '../logic/types';
import { navigate, P } from '../router';

/** Página inicial do organizador dentro de um torneio, conforme o status. */
export function orgHome(v: AppState): string {
  const st = S.tournamentStatus(v);
  if (st === 'finalizado') return 'resultados';
  if (st === 'rascunho') return 'torneio';
  if (v.bracketsPublished) return 'dia';
  return 'inscricoes';
}

export function StatusBadge({ s }: { s: { published: boolean; bracketsPublished: boolean; matches: Match[] } }) {
  const st = S.tournamentStatus(s);
  return <span className={`tstatus ${st}`}>{S.STATUS_TEXT[st]}</span>;
}

/** D1 — "Torneios": todos os torneios do organizador. */
export function D1Torneios({ root }: { root: RootState }) {
  const views = root.tournaments.map((t) => S.viewOf(root, t.id));
  const isPast = (v: AppState) => S.tournamentStatus(v) === 'finalizado';
  const upcoming = views.filter((v) => !isPast(v)).sort((a, b) => a.tournament!.date.localeCompare(b.tournament!.date));
  const past = views.filter(isPast).sort((a, b) => b.tournament!.date.localeCompare(a.tournament!.date));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="crumb">Organizador › D1</div>
          <h1>Torneios</h1>
          <div className="small muted">Todos os torneios que você criou. Abra um torneio para gerenciar inscrições, chaves e o dia do evento.</div>
        </div>
        <button className="btn btn-primary btn-lg" onClick={() => navigate('/org/novo')}>
          + Criar novo torneio
        </button>
      </div>

      <div className="stack-lg">
        <section className="stack">
          <h2 className="section-title">Próximos e em andamento</h2>
          {upcoming.length ? (
            <div className="tlist">
              {upcoming.map((v) => (
                <TCard key={v.tid} v={v} current={v.tid === root.activeId} />
              ))}
            </div>
          ) : (
            <div className="empty card">Nenhum torneio em aberto. Crie um novo torneio.</div>
          )}
        </section>
        {past.length > 0 && (
          <section className="stack">
            <h2 className="section-title">Anteriores</h2>
            <div className="tlist">
              {past.map((v) => (
                <TCard key={v.tid} v={v} current={v.tid === root.activeId} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function TCard({ v, current }: { v: AppState; current: boolean }) {
  const t = v.tournament!;
  const st = S.tournamentStatus(v);
  const f = S.finance(v);
  const done = v.matches.filter((m) => m.status === 'finalizado' || m.status === 'wo').length;
  const open = () => navigate(P.org(v.tid) + orgHome(v));
  return (
    <div
      className={`card tcard ${current ? 'current' : ''}`}
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open())}
      aria-label={`Abrir ${t.name}`}
    >
      <div className="row between" style={{ alignItems: 'flex-start', gap: 8 }}>
        <h3>{t.name}</h3>
        <StatusBadge s={v} />
      </div>
      <div className="meta">
        <span>📅 {fmtDateLong(t.date)}</span>
        <span className="ellipsis">📍 {t.venue.split('—')[0].trim()}</span>
        <span>
          👥 <b className="num">{f.registered}</b> dupla{f.registered === 1 ? '' : 's'} · {t.categories.length} categoria{t.categories.length === 1 ? '' : 's'}
          {st !== 'rascunho' && f.collected > 0 && <> · {fmtMoney(f.collected)} arrecadado</>}
        </span>
        {(st === 'andamento' || st === 'chaves') && (
          <span>
            🏐 {done}/{v.matches.length} jogos finalizados
          </span>
        )}
      </div>
      {st === 'finalizado' && (
        <div className="podium-mini">
          {t.categories.map((c) => {
            const p = S.podium(v, c.id);
            return p ? (
              <span key={c.id} className="ellipsis">
                🏆 <b>{c.short}:</b> {S.pairShort(S.pairById(v, p.first))}
              </span>
            ) : null;
          })}
        </div>
      )}
      <div className="foot" onClick={(e) => e.stopPropagation()}>
        <button className="btn btn-sm btn-primary" onClick={open}>
          {st === 'finalizado' ? 'Ver resultados' : st === 'rascunho' ? 'Continuar editando' : 'Gerenciar'}
        </button>
        {v.published && (
          <button className="btn btn-sm" onClick={() => navigate(P.pub(v.tid))}>
            Página pública
          </button>
        )}
        {current && <span className="tiny muted" style={{ alignSelf: 'center' }}>Selecionado</span>}
      </div>
    </div>
  );
}
