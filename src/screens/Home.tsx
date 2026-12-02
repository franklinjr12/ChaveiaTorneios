import { Logo } from '../components/ui';
import { navigate } from '../router';

const FEATURES = [
  { icon: '💸', title: 'Inscrições com Pix', text: 'As duplas se inscrevem pelo celular e pagam por Pix. Você acompanha quem já pagou em tempo real.' },
  { icon: '🧩', title: 'Chaves e agenda automáticas', text: 'Sorteio de grupos e mata-mata com horários por quadra gerados em segundos, com ajustes manuais.' },
  { icon: '🏟️', title: 'Gestão do dia por quadra', text: 'Chame as duplas, acompanhe atrasos e reorganize os jogos sem planilha e sem gritaria.' },
  { icon: '🏐', title: 'Placar na quadra', text: 'O placar é lançado direto do celular, set a set, e as chaves avançam sozinhas.' },
  { icon: '📱', title: 'Meus jogos para o atleta', text: 'Cada atleta vê seus próximos jogos, quadra e horário com um código simples.' },
  { icon: '📺', title: 'Modo TV', text: 'Painel para telão com jogos em andamento, próximos e classificação ao vivo.' },
];

const STEPS = [
  { n: 1, title: 'Crie', text: 'Defina categorias, quadras, valores e publique a página do torneio.' },
  { n: 2, title: 'Receba inscrições', text: 'Compartilhe o link. As duplas se inscrevem e pagam por Pix.' },
  { n: 3, title: 'Jogue', text: 'Gere as chaves, lance os placares e coroe os campeões no pódio.' },
];

export function Home() {
  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-brand">
          <Logo size={26} />
          <span>
            Chaveia<b>Torneios</b>
          </span>
        </div>
        <button className="btn btn-sm" onClick={() => navigate('/org')}>
          Entrar no demo
        </button>
      </header>

      <section className="lp-hero">
        <div className="lp-wrap">
          <span className="lp-kicker">Vôlei de praia · duplas amadoras</span>
          <h1>Seu torneio de vôlei de praia, do sorteio ao pódio</h1>
          <p className="lp-sub">
            Inscrições, chaves, quadras, placares e telão em um só lugar. Menos planilha, mais jogo na areia.
          </p>
          <div className="lp-cta">
            <button className="btn btn-primary btn-lg" onClick={() => navigate('/org')}>
              Ver demo do organizador
            </button>
            <button className="btn btn-lg" onClick={() => navigate('/t')}>
              Ver como atleta
            </button>
            <button className="btn btn-lg lp-ghost" onClick={() => navigate('/tv')}>
              📺 Modo TV
            </button>
          </div>
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-wrap">
          <h2>Tudo o que seu torneio precisa</h2>
          <div className="lp-grid">
            {FEATURES.map((f) => (
              <article key={f.title} className="lp-card">
                <span className="lp-ico" aria-hidden>
                  {f.icon}
                </span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section lp-sand">
        <div className="lp-wrap">
          <h2>Como funciona</h2>
          <ol className="lp-steps">
            {STEPS.map((s) => (
              <li key={s.n}>
                <span className="lp-num">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-band">
        <div className="lp-wrap">
          <h2>Pronto para chamar as duplas pra quadra?</h2>
          <p>Explore o demo completo, sem cadastro.</p>
          <button className="btn btn-lg lp-band-btn" onClick={() => navigate('/org')}>
            Ver demo do organizador
          </button>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="lp-wrap">
          <span>
            © {new Date().getFullYear()} ChaveiaTorneios · Demo de apresentação
          </span>
        </div>
      </footer>
    </div>
  );
}
