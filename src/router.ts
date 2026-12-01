import { useEffect, useState } from 'react';

export type Role = 'org' | 'atleta' | 'tv';

export const getPath = () => {
  const h = window.location.hash.replace(/^#/, '');
  return h.startsWith('/') ? h : '/' + h;
};

export function useRoute(): string[] {
  const [path, setPath] = useState(getPath());
  useEffect(() => {
    const on = () => {
      setPath(getPath());
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return path.split('/').filter(Boolean).map(decodeURIComponent);
}

export function navigate(path: string) {
  const target = '#' + path;
  if (window.location.hash !== target) window.location.hash = target;
  window.scrollTo(0, 0);
  document.querySelectorAll('.phone-scroll').forEach((el) => el.scrollTo(0, 0));
}

export const roleOf = (seg: string[]): Role => {
  if (seg[0] === 'tv') return 'tv';
  if (seg[0] === 'org') return 'org';
  return 'atleta';
};

export const publicUrl = (path: string) => `${window.location.origin}${window.location.pathname}#${path}`;

/** Rotas por torneio. */
export const P = {
  /** organizador: `/org/t/<id>/` + página */
  org: (tid: string) => `/org/t/${encodeURIComponent(tid)}/`,
  /** página pública do torneio (D2/D7) */
  pub: (tid: string) => `/t/${encodeURIComponent(tid)}`,
  /** "Meus jogos": `/meus-jogos/<id>/` + código */
  mj: (tid: string) => `/meus-jogos/${encodeURIComponent(tid)}/`,
  tv: (tid: string) => `/tv/${encodeURIComponent(tid)}`,
};
