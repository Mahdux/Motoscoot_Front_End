import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, X } from 'lucide-react';
import { useAppNavigation } from '../../context/NavigationContext';
import { useHeroImages } from '../../hooks/useHeroImages';
import { HERO_ALT } from '../../config/heroDefaults';
import { HOME_SEO } from '../../src/seo/snapshots';
import type { BasePageProps, ViewStateName } from '../../types';
import type { HeroPhoto } from '../../utils/homePreviewUrl';
import { getUrlFromState } from '../../utils/urlUtils';
import SEO from '../common/SEO';
import PopularBrands from '../PopularBrands';
import PopularModels from '../PopularModels';
import RecentListings from '../RecentListings';
import Reviews from '../Reviews';
import { PreviewHeader, useOpenPrivate } from './PreviewHeader';
import { PreviewSearch } from './PreviewSearch';
import helmetWide from '../../src/assets/home-preview/casque-large.webp';
import helmetTall from '../../src/assets/home-preview/casque-etroit.webp';
import buyPhoto from '../../src/assets/home-preview/acheter.webp';
import newPhoto from '../../src/assets/home-preview/neuf.webp';
import sellPhoto from '../../src/assets/home-preview/vendre.webp';
import './homePreview.css';

const FONT_URL = 'https://fonts.googleapis.com/css2?family=Mulish:wght@500;700&display=swap';

/** Mulish is asked for on this page only: the rest of the site keeps Inter. */
function useMulish() {
  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_URL}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONT_URL;
    document.head.appendChild(link);
  }, []);
}

const PHOTOS: { key: HeroPhoto; label: string }[] = [
  { key: 'pilote', label: 'Pilote' },
  { key: 'casque', label: 'Casque' },
];

interface Service {
  photo: string;
  alt: string;
  /** Product shot on white: shown whole, on the grey of its frame. */
  cutout?: boolean;
  title: string;
  text: string;
  button?: { label: string; view: ViewStateName; isPrivate?: boolean };
  more?: { label: string; view: ViewStateName };
}

const SERVICES: Service[] = [
  {
    photo: buyPhoto, alt: 'BMW GS 1200 d’occasion',
    title: 'Occasion moto et scooter',
    text: 'Photos, prix et kilométrage visibles avant votre appel',
    button: { label: 'Acheter', view: 'search' },
    more: { label: 'Nos conseils', view: 'tips' },
  },
  {
    photo: newPhoto, alt: 'Scooter SMT Maxima 125 neuf', cutout: true,
    title: 'Modèles neufs',
    text: 'Comparez le prix, le moteur et l’équipement de chaque modèle avant d’acheter',
    more: { label: 'Fiches techniques', view: 'tech-specs-brands' },
  },
  {
    photo: sellPhoto, alt: 'Scooter Zontes 368G à vendre',
    title: 'Vendre gratuitement',
    text: 'Vos photos, votre prix, votre annonce visible partout en Tunisie',
    button: { label: 'Vendre', view: 'deposit', isPrivate: true },
  },
];

const at = (i: number) => ({ '--i': i } as React.CSSProperties);

/**
 * Unlisted test page of the new home hero, opened from the « © » of the footer
 * or at /?apercu=hero: header, hero and services rebuilt on the structure of
 * the reference site, then the sections of the real home page. The public
 * home page (config/routes.tsx, 'home') is not touched. Delete this folder,
 * utils/homePreviewUrl.ts and their uses once the owner has decided.
 */
const HomePreview: React.FC<BasePageProps> = ({ onNavigate }) => {
  const { params } = useAppNavigation();
  const { desktopUrl, mobileUrl } = useHeroImages();
  const openPrivate = useOpenPrivate();
  const [showSwitch, setShowSwitch] = useState(true);
  useMulish();

  const photo: HeroPhoto = params.photo === 'casque' ? 'casque' : 'pilote';
  const [wide, tall] = photo === 'casque' ? [helmetWide, helmetTall] : [desktopUrl, mobileUrl];

  return (
    <>
      {/* A variant of the home page: its canonical is the home page. */}
      <SEO title={HOME_SEO.title} rawTitle description={HOME_SEO.description} url="/" />

      <div className="hp" data-photo={photo}>
        <PreviewHeader />

        <section className="hp-hero">
          <div className="hp-photo">
            <picture key={photo}>
              <source media="(min-width: 685px)" srcSet={wide} />
              <img src={tall} alt={HERO_ALT} fetchPriority="high" decoding="async" />
            </picture>
          </div>

          {showSwitch && (
            <nav className="hp-switch" aria-label="Photo de l’aperçu">
              <span>Photo</span>
              {PHOTOS.map(({ key, label }) => (
                <Link key={key} replace to={getUrlFromState('home-preview', { photo: key })} aria-current={photo === key ? 'true' : undefined}>{label}</Link>
              ))}
              <button type="button" aria-label="Masquer le choix de photo" onClick={() => setShowSwitch(false)}><X size={14} aria-hidden="true" /></button>
            </nav>
          )}

          <div className="hp-wrap hp-split">
            <h1>
              <span className="hp-verbs">
                <i className="hp-in" style={at(0)}>Achetez.</i> <i className="hp-in" style={at(1)}>Roulez.</i> <i className="hp-in" style={at(2)}>Vendez.</i>
              </span>{' '}
              <span className="hp-sub hp-in" style={at(3)}>Motos et scooters en&nbsp;Tunisie</span>
            </h1>
            <PreviewSearch />
          </div>
        </section>

        <section className="hp-services" aria-label="Nos services">
          {SERVICES.map(({ photo: src, alt, cutout, title, text, button, more }) => (
            <article key={title}>
              <figure className={cutout ? 'is-cutout' : undefined}>
                <img src={src} alt={alt} width={960} height={720} loading="lazy" decoding="async" />
              </figure>
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
                <div className="hp-actions">
                  {button && (button.isPrivate
                    ? <button type="button" className="hp-btn" onClick={() => openPrivate(button.view)}>{button.label}</button>
                    : <Link to={getUrlFromState(button.view)} className="hp-btn">{button.label}</Link>)}
                  {more && <Link to={getUrlFromState(more.view)} className="hp-more">{more.label}<ChevronRight size={16} aria-hidden="true" /></Link>}
                </div>
              </div>
            </article>
          ))}
        </section>
      </div>

      <PopularBrands onNavigate={onNavigate} />
      <PopularModels onNavigate={onNavigate} />
      <RecentListings onNavigate={onNavigate} />
      <Reviews />
    </>
  );
};

export default HomePreview;
