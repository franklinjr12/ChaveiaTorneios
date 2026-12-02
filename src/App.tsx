import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Toasts, toast, Modal, Logo } from './components/ui';
import * as S from './logic/state';
import { fmtClock, fmtDateShort } from './logic/time';
import { navigate, P, publicUrl, roleOf, useRoute, type Role } from './router';
import { resetAll, sync, update, updateT, useRootState, useLocalPref, useTick } from './store';
import { D1Criar } from './screens/D1Criar';
import { D1Torneios, orgHome, StatusBadge } from './screens/D1Torneios';
import { D2D7Publica } from './screens/D2D7Publica';
import { D3Inscricao } from './screens/D3Inscricao';
import { D4Pagamento } from './screens/D4Pagamento';
import { D5Inscricoes } from './screens/D5Inscricoes';
import { D6Chaves } from './screens/D6Chaves';
import { D8MeusJogos } from './screens/D8MeusJogos';
import { D9Dia } from './screens/D9Dia';
import { D10Partida } from './screens/D10Partida';
import { D11TV } from './screens/D11TV';
import { Home } from './screens/Home';
import { Resultados } from './screens/Resultados';
import type { AppState, RootState } from './logic/types';

const LAST = 'chaveia:last:';

/** Torneio "da vez" quando a rota não diz qual: o selecionado pelo organizador. */
function activeId(r: RootState): string | null {
  return S.recById(r, r.activeId)?.id ?? r.tournaments.find((t) => S.tournamentStatus(t) !== 'finalizado')?.id ?? r.tournaments[0]?.id ?? null;
}

function defaultFor(role: Role, r: RootState): string {
  const id = activeId(r);
  if (role === 'tv') return '/tv';
  if (role === 'atleta') return id ? P.pub(id) : '/t';
  return '/org';
}

export default function App() {
  const root = useRootState();
  const seg = useRoute();
  const role = roleOf(seg);
  useTick(root.clock.runningSince != null ? 1000 : 15000);

  // torneio da rota (ou o ativo quando a rota não especifica)
  const [a, b, c, d, e] = seg;
  let routeTid: string | null = null;
  if (a === 'org' && b === 't' && c) routeTid = c;
  else if ((a === 't' || a === 'tv') && b) routeTid = b;
  else if (a === 'meus-jogos' && c) routeTid = b;
  const legacyCode = a === 'meus-jogos' && b && !c ? b : null;
  const ctxTid = routeTid ?? (a === 'org' && b === 'novo' ? null : activeId(root));
  const v = useMemo(() => S.viewOf(root, ctxTid), [root, ctxTid]);
  const exists = !!S.recById(root, ctxTid);

  useEffect(() => {
    if (!seg.length) navigate(defaultFor('org', root));
  }, [seg.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // redirecionamentos de rotas antigas / sem torneio
  useEffect(() => {
    const id = activeId(root);
    if (a === 't' && !b && id) navigate(P.pub(id));
    else if (a === 'org' && b && b !== 't' && b !== 'novo') navigate(id ? P.org(id) + (b === 'criar' ? 'torneio' : b) + (c ? '/' + c : '') : '/org');
    else if (legacyCode) {
      const hit = [S.recById(root, id), ...root.tournaments].find((t) => t && t.pairs.some((p) => p.athletes.some((x) => x.code === legacyCode.toUpperCase())));
      if (hit) navigate(P.mj(hit.id) + legacyCode);
    }
  }, [a, b, c, legacyCode]); // eslint-disable-line react-hooks/exhaustive-deps

  // o organizador seleciona o torneio: Atleta e TV (sem torneio na rota) seguem
  useEffect(() => {
    if (role === 'org' && routeTid && exists && root.activeId !== routeTid) update((r) => (r.activeId = routeTid));
  }, [role, routeTid, exists]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (seg.length) sessionStorage.setItem(LAST + role, '/' + seg.map(encodeURIComponent).join('/'));
    document.body.classList.toggle('tv-mode', role === 'tv');
  }, [seg, role]);

  const switchRole = (r: Role) => {
    if (r === role) return;
    // ao trocar de perfil, acompanha o torneio selecionado
    if (ctxTid && exists) {
      if (r === 'org') return navigate(P.org(ctxTid) + orgHome(v));
      if (r === 'atleta') return navigate(P.pub(ctxTid));
      if (r === 'tv') return navigate(P.tv(ctxTid));
    }
    navigate(sessionStorage.getItem(LAST + r) ?? defaultFor(r, root));
  };

  const notFound = (
    <div className="page narrow">
      <div className="empty">
        <div style={{ fontSize: 40 }}>🏐</div>
        <p>Torneio não encontrado.</p>
        <button className="btn btn-primary" onClick={() => navigate(role === 'org' ? '/org' : defaultFor(role, root))}>
          {role === 'org' ? 'Ver torneios' : 'Ir para o torneio atual'}
        </button>
      </div>
    </div>
  );

  let content: ReactNode;
  if (a === 'tv') content = exists ? <D11TV s={v} /> : notFound;
  else if (a === 'org') {
    if (!b) content = <D1Torneios root={root} />;
    else if (b === 'novo')
      content = <D1Criar s={v} />;
    else if (b === 't' && !exists) content = notFound;
    else if (b === 't' && d === 'partida' && e)
      content = (
        <PhoneFrame>
          <D10Partida s={v} id={e} />
        </PhoneFrame>
      );
    else if (b === 't') content = <OrgShell s={v} page={d ?? ''} />;
    else content = null;
  } else if (a === 'meus-jogos')
    content = legacyCode ? null : exists ? (
      <PhoneFrame>
        <D8MeusJogos s={v} code={c ?? ''} />
      </PhoneFrame>
    ) : (
      notFound
    );
  else if (!exists) content = notFound;
  else if (c === 'inscricao')
    content = (
      <PhoneFrame>
        <D3Inscricao s={v} catId={d ?? ''} />
      </PhoneFrame>
    );
  else if (c === 'pagamento')
    content = (
      <PhoneFrame>
        <D4Pagamento s={v} pairId={d ?? ''} />
      </PhoneFrame>
    );
  else
    content = (
      <PhoneFrame>
        <D2D7Publica s={v} tab={c} />
      </PhoneFrame>
    );

  if (a === 'home')
    return (
      <>
        <Home />
        <Toasts />
      </>
    );

  return (
    <>
      <TopBar s={v} hasT={exists} role={role} onRole={switchRole} />
      <main className="app-body">{content}</main>
      <Toasts />
    </>
  );
}

// ---------------------------------------------------------------- barra de apresentação
function TopBar({ s, hasT, role, onRole }: { s: AppState; hasT: boolean; role: Role; onRole: (r: Role) => void }) {
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState(false);
  const last = useRef(s.rev);
  useEffect(() => {
    if (last.current !== s.rev) {
      last.current = s.rev;
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 1000);
      return () => clearTimeout(t);
    }
  }, [s.rev]);
  const now = S.nowMs(s);
  const running = s.clock.runningSince != null;
  const ok = sync.online && !sync.pending;
  return (
    <>
      <header className="topbar">
        <div className="brand" title="ChaveiaTorneios — demo">
          <Logo />
          <span>
            Chaveia<b>Torneios</b>
          </span>
        </div>
        <div className="roleswitch" role="tablist" aria-label="Perfil">
          {(
            [
              ['org', 'Organizador'],
              ['atleta', 'Atleta'],
              ['tv', 'TV'],
            ] as [Role, string][]
          ).map(([r, l]) => (
            <button key={r} role="tab" aria-selected={role === r} className={role === r ? 'on' : ''} onClick={() => onRole(r)}>
              {r === 'org' ? (
                <>
                  <span className="hide-xs">{l}</span>
                  <span className="show-xs">Org.</span>
                </>
              ) : (
                l
              )}
            </button>
          ))}
        </div>
        <div className="spacer" />
        <div className="clockbox" title="Relógio simulado do demo">
          <span className="date">{fmtDateShort(now)}</span>
          <span>{fmtClock(now)}</span>
          <button
            className="iconbtn"
            aria-label={running ? 'Pausar relógio' : 'Iniciar relógio'}
            title={running ? 'Pausar relógio simulado' : 'Deixar o relógio simulado correr'}
            onClick={() => updateT(s.tid, (d) => S.toggleClock(d))}
          >
            {running ? '❚❚' : '▶'}
          </button>
        </div>
        <span className={`syncpill ${flash ? 'flash' : ''} ${ok ? '' : 'off'}`} title={`Sincronização entre abas via ${sync.mode}`}>
          <span className="dot" />
          <span className="sp-lbl">{ok ? 'Sincronizado' : 'Não sincronizado'}</span>
        </span>
        <button className="iconbtn" onClick={() => setOpen(true)} aria-label="Controles do demo" title="Controles do demo">
          <GearIcon /> <span className="gearlbl">Demo</span>
        </button>
      </header>
      {open && <DemoDrawer s={s} hasT={hasT} onClose={() => setOpen(false)} />}
    </>
  );
}

function GearIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

// ---------------------------------------------------------------- gaveta "Demo" (7.5)
function DemoDrawer({ s, hasT, onClose }: { s: AppState; hasT: boolean; onClose: () => void }) {
  const [cat, setCat] = useState<string>('');
  const [court, setCourt] = useState(2);
  const [confirmReset, setConfirmReset] = useState(false);
  const cats = s.tournament?.categories ?? [];
  const ro = !hasT || S.isReadOnly(s);
  const live = s.bracketsPublished && !ro;
  const tid = s.tid;
  return (
    <>
      <div className="drawer-overlay" onClick={() => !confirmReset && onClose()} />
      <aside className="drawer" aria-label="Controles do demo">
        <header>
          <div>
            <div className="section-title">Controles do demo</div>
            <div className="tiny muted">Atalhos de apresentação (simulação)</div>
          </div>
          <button className="btn btn-sm btn-ghost" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </header>
        <div className="body">
          <div className={`banner ${ro ? 'warn' : 'info'} small`}>
            {hasT ? (
              <span>
                Torneio selecionado: <b>{s.tournament?.name}</b>
                {ro && ' — finalizado (somente leitura). Os controles 1–5 valem para torneios em aberto.'}
              </span>
            ) : (
              <span>Nenhum torneio selecionado. Abra um torneio na lista para usar os controles 1–5.</span>
            )}
          </div>
          <div className="demo-step">
            <div className="row">
              <span className="n">1</span>
              <b>Preencher inscrições</b>
            </div>
            <p className="small muted">15 duplas (12 pagas, 3 pendentes) em Masculino B e Feminino B + 4 duplas no Misto (Rafael Moreira joga Masc B e Misto).</p>
            <button
              className="btn btn-dark btn-block"
              disabled={ro || s.bracketsPublished}
              onClick={() => {
                updateT(tid, (d) => S.seedRegistrations(d));
                toast('Inscrições de exemplo carregadas');
              }}
            >
              Preencher inscrições (15 duplas)
            </button>
          </div>

          <div className="demo-step">
            <div className="row">
              <span className="n">2</span>
              <b>Ir para o dia do evento</b>
            </div>
            <p className="small muted">
              Relógio para 08:00 do dia do torneio selecionado.{!s.bracketsPublished && ' As chaves ainda não foram publicadas: serão sorteadas e publicadas automaticamente.'}
            </p>
            <button
              className="btn btn-dark btn-block"
              disabled={ro}
              onClick={() => {
                updateT(tid, (d) => S.goToEventDay(d));
                toast('Relógio em 08:00 — dia do evento');
                navigate(P.org(tid) + 'dia');
              }}
            >
              Ir para dia do evento (08:00)
            </button>
          </div>

          <div className="demo-step">
            <div className="row">
              <span className="n">3</span>
              <b>Avançar relógio</b>
              <span className="grow" />
              <span className="kbd">{fmtClock(S.nowMs(s))}</span>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn grow" onClick={() => updateT(tid, (d) => S.advanceClock(d, 5))}>
                +5 min
              </button>
              <button className="btn grow" onClick={() => updateT(tid, (d) => S.advanceClock(d, 15))}>
                +15 min
              </button>
              <button className="btn" onClick={() => updateT(s.tid, (d) => S.toggleClock(d))} title="Relógio corre em tempo real">
                {s.clock.runningSince != null ? '❚❚ Pausar' : '▶ Correr'}
              </button>
            </div>
          </div>

          <div className="demo-step">
            <div className="row">
              <span className="n">4</span>
              <b>Simular resultados</b>
            </div>
            <button
              className="btn btn-dark btn-block"
              style={{ marginTop: 8 }}
              disabled={!live}
              onClick={() => {
                let done: string | null = null;
                updateT(tid, (d) => {
                  const m = S.autoPlayNext(d);
                  if (m) done = `Jogo ${m.number} finalizado (Quadra ${m.court})`;
                });
                toast(done ?? 'Nenhuma partida pronta para simular');
              }}
            >
              Simular próximo placar
            </button>
            <div className="row" style={{ marginTop: 8 }}>
              <select className="input grow" value={cat} onChange={(e) => setCat(e.target.value)} disabled={!live} aria-label="Categoria">
                <option value="">Todas as categorias</option>
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                className="btn"
                disabled={!live}
                onClick={() => {
                  let n = 0;
                  updateT(tid, (d) => {
                    n = S.finishGroupStage(d, cat || undefined);
                  });
                  toast(n ? `${n} jogos de grupo finalizados — chaves preenchidas` : 'Fase de grupos já encerrada');
                }}
              >
                Finalizar grupos
              </button>
            </div>
            {!live && <p className="tiny muted">Disponível depois de publicar as chaves.</p>}
          </div>

          <div className="demo-step">
            <div className="row">
              <span className="n">5</span>
              <b>Injetar atraso</b>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <select className="input" style={{ width: 130 }} value={court} onChange={(e) => setCourt(+e.target.value)} aria-label="Quadra">
                {S.courtsList(s).map((c) => (
                  <option key={c} value={c}>
                    Quadra {c}
                  </option>
                ))}
              </select>
              <button
                className="btn btn-dark grow"
                disabled={ro}
                onClick={() => {
                  updateT(tid, (d) => S.injectDelay(d, court, 15));
                  toast(`+15 min de atraso na Quadra ${court}`);
                }}
              >
                +15 min na Quadra {court}
              </button>
            </div>
            {Object.entries(s.courtDelay).some(([, v]) => v > 0) && (
              <div className="tiny muted" style={{ marginTop: 6 }}>
                Atrasos ativos:{' '}
                {Object.entries(s.courtDelay)
                  .filter(([, v]) => v > 0)
                  .map(([k, v]) => `Q${k} +${v} min`)
                  .join(' · ')}{' '}
                <button className="btn btn-xs btn-ghost" onClick={() => updateT(tid, (d) => S.courtsList(d).forEach((c) => S.clearDelay(d, c)))}>
                  zerar
                </button>
              </div>
            )}
          </div>

          <div className="demo-step">
            <div className="row">
              <span className="n">6</span>
              <b>Resetar demo</b>
            </div>
            <p className="small muted">Apaga tudo (em todas as abas) e volta ao início: lista de torneios com os 2 torneios passados e a Copa Areia Curitiba com inscrições abertas.</p>
            <button className="btn btn-danger btn-block" onClick={() => setConfirmReset(true)}>
              Resetar demo
            </button>
          </div>

          <hr className="sep" />
          <div className="col">
            <b>Abrir em outra janela</b>
            <div className="row wrap">
              <button className="btn btn-sm" disabled={!hasT} onClick={() => window.open(publicUrl(P.pub(tid)), 'chaveia-atleta', 'width=430,height=900')}>
                📱 Atleta (tamanho celular)
              </button>
              <button className="btn btn-sm" disabled={!hasT} onClick={() => window.open(publicUrl(P.tv(tid)), 'chaveia-tv')}>
                📺 TV
              </button>
            </div>
          </div>
          <hr className="sep" />
          <details className="collapse">
            <summary>Roteiro do demo (~8 min)</summary>
            <ol className="small" style={{ paddingLeft: 18 }}>
              <li>Organizador: em "Torneios", abrir a Copa Areia Curitiba (ou "Criar novo torneio"). Copiar o link. Preencher inscrições.</li>
              <li>Segunda aba (celular): página do torneio → "Inscrever dupla" no Masculino B.</li>
              <li>Pix: "Já paguei". Mostrar o link "Meus jogos".</li>
              <li>Organizador (Inscrições): nova dupla Paga, total +R$ 120. Marcar uma pendente como paga. Taxa da plataforma.</li>
              <li>"Gerar chaves": trocar duas duplas e publicar.</li>
              <li>Atleta: página do evento → "Meus jogos".</li>
              <li>Abrir a TV numa terceira janela.</li>
              <li>Dia do evento: chamar, abrir partida, pontuar, finalizar.</li>
              <li>Injetar 15 min de atraso na Quadra 2.</li>
              <li>Finalizar grupos; jogar uma semifinal em sets.</li>
              <li>Pódio e perguntas ao treinador.</li>
            </ol>
          </details>
        </div>
      </aside>
      {confirmReset && (
        <Modal
          title="Resetar demo?"
          onClose={() => setConfirmReset(false)}
          actions={
            <>
              <button className="btn" onClick={() => setConfirmReset(false)}>
                Cancelar
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  resetAll(S.initialRoot());
                  Object.keys(sessionStorage)
                    .filter((k) => k.startsWith(LAST))
                    .forEach((k) => sessionStorage.removeItem(k));
                  setConfirmReset(false);
                  onClose();
                  navigate('/org');
                  toast('Demo resetado');
                }}
              >
                Resetar tudo
              </button>
            </>
          }
        >
          <p>Todos os torneios, inscrições, chaves e placares voltam ao estado inicial do demo, em todas as abas abertas.</p>
        </Modal>
      )}
    </>
  );
}

// ---------------------------------------------------------------- shell do organizador (por torneio)
const ORG_PAGES: { key: string; label: string; ix: string; need?: (s: AppState) => boolean }[] = [
  { key: 'torneio', label: 'Configurações', ix: 'D1' },
  { key: 'inscricoes', label: 'Inscrições e pagamentos', ix: 'D5', need: (s) => s.published },
  { key: 'chaves', label: 'Gerar chaves', ix: 'D6', need: (s) => s.published && !S.isReadOnly(s) },
  { key: 'dia', label: 'Dia do evento', ix: 'D9', need: (s) => s.bracketsPublished && !S.isReadOnly(s) },
  { key: 'resultados', label: 'Resultados', ix: '🏆', need: (s) => S.tournamentStatus(s) === 'finalizado' },
];

function OrgShell({ s, page }: { s: AppState; page: string }) {
  const pages = ORG_PAGES.filter((p) => !p.need || p.need(s));
  const cur = pages.find((p) => p.key === page)?.key ?? orgHome(s);
  useEffect(() => {
    if (cur !== page) navigate(P.org(s.tid) + cur);
  }, [cur, page, s.tid]);
  const nav = pages.map((p) => (
    <button key={p.key} className={`navitem ${cur === p.key ? 'on' : ''}`} onClick={() => navigate(P.org(s.tid) + p.key)}>
      <span className="ix">{p.ix}</span>
      {p.label}
    </button>
  ));
  const back = (
    <button className="navitem back" onClick={() => navigate('/org')}>
      <span className="ix">←</span>Torneios
    </button>
  );
  return (
    <div className="org-shell">
      <aside className="sidebar">
        {back}
        {nav}
        <hr className="sep" />
        <button className="navitem" onClick={() => navigate(P.pub(s.tid))} disabled={!s.published}>
          <span className="ix">D2</span>Página pública
        </button>
        <button className="navitem" onClick={() => window.open(publicUrl(P.tv(s.tid)), 'chaveia-tv')} disabled={!s.published}>
          <span className="ix">TV</span>Abrir TV
        </button>
      </aside>
      <div style={{ minWidth: 0 }}>
        <div className="tctx">
          <button className="linkish" onClick={() => navigate('/org')}>
            Torneios
          </button>
          <span className="muted">›</span>
          <b className="ellipsis">{s.tournament?.name}</b>
          <StatusBadge s={s} />
        </div>
        <nav className="mobnav" aria-label="Organizador">
          {nav}
        </nav>
        {cur === 'torneio' && <D1Criar key={s.tid} s={s} />}
        {cur === 'inscricoes' && <D5Inscricoes key={s.tid} s={s} />}
        {cur === 'chaves' && <D6Chaves key={s.tid} s={s} />}
        {cur === 'dia' && <D9Dia key={s.tid} s={s} />}
        {cur === 'resultados' && <Resultados key={s.tid} s={s} />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- moldura de celular (uiux §2)
function PhoneFrame({ children }: { children: ReactNode }) {
  const [full, setFull] = useLocalPref('phone-full', false);
  return (
    <div className={`phone-stage ${full ? 'full' : ''}`}>
      <div className="phone-toolbar">
        <span>{full ? 'Largura total' : 'Visualização de celular (390 × 844)'}</span>
        <button className="btn btn-xs" onClick={() => setFull(!full)}>
          {full ? '📱 Moldura de celular' : '↔ Largura total'}
        </button>
      </div>
      <div className="phone">
        <div className="phone-scroll">{children}</div>
      </div>
    </div>
  );
}
