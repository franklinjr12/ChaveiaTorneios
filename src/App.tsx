import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Toasts, toast, Modal, Logo } from './components/ui';
import * as S from './logic/state';
import { fmtClock, fmtDateShort } from './logic/time';
import { navigate, publicUrl, roleOf, useRoute, type Role } from './router';
import { resetAll, sync, update, useAppState, useLocalPref, useTick } from './store';
import { D1Criar } from './screens/D1Criar';
import { D2D7Publica } from './screens/D2D7Publica';
import { D3Inscricao } from './screens/D3Inscricao';
import { D4Pagamento } from './screens/D4Pagamento';
import { D5Inscricoes } from './screens/D5Inscricoes';
import { D6Chaves } from './screens/D6Chaves';
import { D8MeusJogos } from './screens/D8MeusJogos';
import { D9Dia } from './screens/D9Dia';
import { D10Partida } from './screens/D10Partida';
import { D11TV } from './screens/D11TV';
import type { AppState } from './logic/types';

const LAST = 'chaveia:last:';

function defaultFor(role: Role, s: AppState): string {
  if (role === 'tv') return '/tv';
  if (role === 'atleta') return '/t';
  if (!s.tournament) return '/org/criar';
  if (s.bracketsPublished) return '/org/dia';
  return '/org/inscricoes';
}

export default function App() {
  const s = useAppState();
  const seg = useRoute();
  const role = roleOf(seg);
  useTick(s.clock.runningSince != null ? 1000 : 15000);

  useEffect(() => {
    if (!seg.length) navigate(defaultFor('org', s));
  }, [seg.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (seg.length) sessionStorage.setItem(LAST + role, '/' + seg.map(encodeURIComponent).join('/'));
    document.body.classList.toggle('tv-mode', role === 'tv');
  }, [seg, role]);

  const switchRole = (r: Role) => {
    if (r === role) return;
    navigate(sessionStorage.getItem(LAST + r) ?? defaultFor(r, s));
  };

  let content: ReactNode;
  const [a, b, c] = seg;
  if (a === 'tv') content = <D11TV s={s} />;
  else if (a === 'org') {
    if (b === 'partida' && c)
      content = (
        <PhoneFrame>
          <D10Partida s={s} id={c} />
        </PhoneFrame>
      );
    else content = <OrgShell s={s} page={b ?? ''} />;
  } else if (a === 'meus-jogos')
    content = (
      <PhoneFrame>
        <D8MeusJogos s={s} code={b ?? ''} />
      </PhoneFrame>
    );
  else if (a === 't' && b === 'inscricao')
    content = (
      <PhoneFrame>
        <D3Inscricao s={s} catId={c ?? ''} />
      </PhoneFrame>
    );
  else if (a === 't' && b === 'pagamento')
    content = (
      <PhoneFrame>
        <D4Pagamento s={s} pairId={c ?? ''} />
      </PhoneFrame>
    );
  else
    content = (
      <PhoneFrame>
        <D2D7Publica s={s} tab={b} />
      </PhoneFrame>
    );

  return (
    <>
      <TopBar s={s} role={role} onRole={switchRole} />
      <main className="app-body">{content}</main>
      <Toasts />
    </>
  );
}

// ---------------------------------------------------------------- barra de apresentação
function TopBar({ s, role, onRole }: { s: AppState; role: Role; onRole: (r: Role) => void }) {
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
            onClick={() => update((d) => S.toggleClock(d))}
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
      {open && <DemoDrawer s={s} onClose={() => setOpen(false)} />}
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
function DemoDrawer({ s, onClose }: { s: AppState; onClose: () => void }) {
  const [cat, setCat] = useState<string>('');
  const [court, setCourt] = useState(2);
  const [confirmReset, setConfirmReset] = useState(false);
  const cats = s.tournament?.categories ?? [];
  const live = s.bracketsPublished;
  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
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
          <div className="demo-step">
            <div className="row">
              <span className="n">1</span>
              <b>Preencher inscrições</b>
            </div>
            <p className="small muted">15 duplas (12 pagas, 3 pendentes) em Masculino B e Feminino B + 4 duplas no Misto (Rafael Moreira joga Masc B e Misto).</p>
            <button
              className="btn btn-dark btn-block"
              disabled={s.bracketsPublished}
              onClick={() => {
                update((d) => S.seedRegistrations(d));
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
              Relógio para 08:00 do dia do torneio.{!s.bracketsPublished && ' As chaves ainda não foram publicadas: serão sorteadas e publicadas automaticamente.'}
            </p>
            <button
              className="btn btn-dark btn-block"
              onClick={() => {
                update((d) => S.goToEventDay(d));
                toast('Relógio em 08:00 — dia do evento');
                navigate('/org/dia');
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
              <button className="btn grow" onClick={() => update((d) => S.advanceClock(d, 5))}>
                +5 min
              </button>
              <button className="btn grow" onClick={() => update((d) => S.advanceClock(d, 15))}>
                +15 min
              </button>
              <button className="btn" onClick={() => update((d) => S.toggleClock(d))} title="Relógio corre em tempo real">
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
                update((d) => {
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
                  update((d) => {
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
                disabled={!s.tournament}
                onClick={() => {
                  update((d) => S.injectDelay(d, court, 15));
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
                <button className="btn btn-xs btn-ghost" onClick={() => update((d) => S.courtsList(d).forEach((c) => S.clearDelay(d, c)))}>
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
            <p className="small muted">Apaga tudo (em todas as abas) e volta ao início: criar torneio.</p>
            <button className="btn btn-danger btn-block" onClick={() => setConfirmReset(true)}>
              Resetar demo
            </button>
          </div>

          <hr className="sep" />
          <div className="col">
            <b>Abrir em outra janela</b>
            <div className="row wrap">
              <button className="btn btn-sm" onClick={() => window.open(publicUrl('/t'), 'chaveia-atleta', 'width=430,height=900')}>
                📱 Atleta (tamanho celular)
              </button>
              <button className="btn btn-sm" onClick={() => window.open(publicUrl('/tv'), 'chaveia-tv')}>
                📺 TV
              </button>
            </div>
          </div>
          <hr className="sep" />
          <details className="collapse">
            <summary>Roteiro do demo (~8 min)</summary>
            <ol className="small" style={{ paddingLeft: 18 }}>
              <li>Organizador: criar "Copa Areia Curitiba" pelo preset e publicar. Copiar link.</li>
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
                  resetAll(S.initialState());
                  Object.keys(sessionStorage)
                    .filter((k) => k.startsWith(LAST))
                    .forEach((k) => sessionStorage.removeItem(k));
                  setConfirmReset(false);
                  onClose();
                  navigate('/org/criar');
                  toast('Demo resetado');
                }}
              >
                Resetar tudo
              </button>
            </>
          }
        >
          <p>Torneio, inscrições, chaves e placares serão apagados em todas as abas abertas.</p>
        </Modal>
      )}
    </>
  );
}

// ---------------------------------------------------------------- shell do organizador
const ORG_PAGES: { key: string; label: string; ix: string; need?: (s: AppState) => boolean }[] = [
  { key: 'criar', label: 'Torneio', ix: 'D1' },
  { key: 'inscricoes', label: 'Inscrições e pagamentos', ix: 'D5', need: (s) => !!s.tournament },
  { key: 'chaves', label: 'Gerar chaves', ix: 'D6', need: (s) => !!s.tournament },
  { key: 'dia', label: 'Dia do evento', ix: 'D9', need: (s) => s.bracketsPublished },
];

function OrgShell({ s, page }: { s: AppState; page: string }) {
  const valid = ORG_PAGES.find((p) => p.key === page);
  const cur = valid && (!valid.need || valid.need(s)) ? valid.key : defaultFor('org', s).split('/')[2];
  useEffect(() => {
    if (cur !== page) navigate('/org/' + cur);
  }, [cur, page]);
  const nav = (cls: string) =>
    ORG_PAGES.map((p) => (
      <button
        key={p.key}
        className={`navitem ${cur === p.key ? 'on' : ''} ${cls}`}
        disabled={p.need ? !p.need(s) : false}
        onClick={() => navigate('/org/' + p.key)}
      >
        <span className="ix">{p.ix}</span>
        {p.label}
      </button>
    ));
  return (
    <div className="org-shell">
      <aside className="sidebar">
        <div className="tname">{s.tournament?.name ?? 'Novo torneio'}</div>
        {nav('')}
        <hr className="sep" />
        <button className="navitem" onClick={() => navigate('/t')} disabled={!s.tournament}>
          <span className="ix">D2</span>Página pública
        </button>
        <button className="navitem" onClick={() => window.open(publicUrl('/tv'), 'chaveia-tv')} disabled={!s.tournament}>
          <span className="ix">TV</span>Abrir TV
        </button>
      </aside>
      <div style={{ minWidth: 0 }}>
        <nav className="mobnav" aria-label="Organizador">
          {nav('')}
        </nav>
        {cur === 'criar' && <D1Criar s={s} />}
        {cur === 'inscricoes' && <D5Inscricoes s={s} />}
        {cur === 'chaves' && <D6Chaves s={s} />}
        {cur === 'dia' && <D9Dia s={s} />}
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
