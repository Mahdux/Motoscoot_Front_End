import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleUser, Menu } from 'lucide-react';
import { useAppNavigation } from '../../context/NavigationContext';
import { LOGO_ALT } from '../../config/heroDefaults';
import type { ViewStateName } from '../../types';
import { rememberAfterLogin } from '../../utils/afterLogin';
import { getUrlFromState } from '../../utils/urlUtils';

const LINKS: { view: ViewStateName; label: string }[] = [
  { view: 'search', label: 'Annonces' },
  { view: 'tech-specs-brands', label: 'Fiches techniques' },
  { view: 'comparator', label: 'Comparer' },
  { view: 'scooter-125-prices', label: 'Scooters 125' },
  { view: 'tips', label: 'Nos conseils' },
  { view: 'news', label: 'Actus' },
];

/** Opens a page that needs an account: signed out, sign in first, then land there. */
export function useOpenPrivate() {
  const { isLoggedIn, navigateTo, triggerLogin } = useAppNavigation();
  return (view: ViewStateName) => {
    if (isLoggedIn) { navigateTo(view); return; }
    rememberAfterLogin(getUrlFromState(view));
    triggerLogin();
  };
}

/**
 * Header of the test page, over the photo. As on the reference site, it
 * scrolls away with the page and comes back white and fixed past 160 px, with
 * a single button.
 */
export const PreviewHeader: React.FC = () => {
  const openPrivate = useOpenPrivate();
  const markRef = useRef<HTMLSpanElement>(null);
  const headRef = useRef<HTMLElement>(null);
  const [fixed, setFixed] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!markRef.current) return;
    const watcher = new IntersectionObserver(([mark]) =>
      setFixed(!mark.isIntersecting && mark.boundingClientRect.top < 0));
    watcher.observe(markRef.current);
    return () => watcher.disconnect();
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onPress = (e: PointerEvent) => { if (!headRef.current?.contains(e.target as Node)) setMenu(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPress); document.removeEventListener('keydown', onKey); };
  }, [menu]);

  const go = (view: ViewStateName) => { setMenu(false); openPrivate(view); };
  const links = LINKS.map(({ view, label }) => (
    <Link key={view} to={getUrlFromState(view)} onClick={() => setMenu(false)}>{label}</Link>
  ));

  return (
    <>
      <span ref={markRef} className="hp-mark" aria-hidden="true" />
      <header ref={headRef} className={`hp-head${fixed ? ' is-fixed' : ''}`}>
        <div className="hp-wrap">
          <button type="button" className="hp-burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <Menu aria-hidden="true" />
          </button>
          {/* The logo stays on the test page: it is « the home page » being tried. */}
          <Link to={getUrlFromState('home-preview')} className="hp-logo">
            <img src={`https://www.moto-scoot.tn/site-logo/logo-${fixed ? 'color' : 'white'}.svg`} alt={LOGO_ALT} width={373} height={48} />
          </Link>
          <nav className="hp-nav" aria-label="Principal">{links}</nav>
          <div className="hp-side">
            <button type="button" className="hp-wide hp-top" onClick={() => go('favorites')}>Favoris</button>
            <Link to={getUrlFromState('faq')} className="hp-wide hp-top">Aide</Link>
            <button type="button" className="hp-btn hp-wide hp-top" onClick={() => go('deposit')}>Je vends</button>
            <button type="button" className="hp-narrow hp-top" onClick={() => go('deposit')}>Vendre</button>
            <button type="button" className="hp-narrow hp-account hp-top" aria-label="Mon compte" onClick={() => go('dashboard')}>
              <CircleUser size={20} aria-hidden="true" />
            </button>
            <button type="button" className="hp-btn hp-scrolled" onClick={() => go('deposit')}>Vendre</button>
          </div>
        </div>
        {menu && (
          <nav className="hp-drawer" aria-label="Menu">
            {links}
            <button type="button" onClick={() => go('favorites')}>Favoris</button>
            <Link to={getUrlFromState('faq')} onClick={() => setMenu(false)}>Aide</Link>
          </nav>
        )}
      </header>
    </>
  );
};
