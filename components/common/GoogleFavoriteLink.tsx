import React from 'react';
import { Star } from 'lucide-react';
import { GOOGLE_FAVORITES_URL, GOOGLE_FAVORITES_LABEL } from '../../utils/googleFavorites';

interface GoogleFavoriteLinkProps {
  /** `dark` on the black footer, `light` on white pages. */
  tone?: 'dark' | 'light';
  className?: string;
}

/** One « Ajouter aux favoris Google » link, used in the footer and articles. */
const GoogleFavoriteLink: React.FC<GoogleFavoriteLinkProps> = ({ tone = 'light', className = '' }) => {
  const toneClass =
    tone === 'dark'
      ? 'bg-neutral-900 border-neutral-800 text-gray-300 hover:bg-primary-600 hover:border-primary-600 hover:text-white'
      : 'bg-white border-gray-200 text-gray-700 hover:border-primary-600 hover:text-primary-600';

  return (
    <a
      href={GOOGLE_FAVORITES_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border text-sm font-bold transition-colors ${toneClass} ${className}`}
    >
      <Star size={16} aria-hidden="true" className="shrink-0" />
      <span>{GOOGLE_FAVORITES_LABEL}</span>
    </a>
  );
};

export default GoogleFavoriteLink;
