import React, { useId } from 'react';

/**
 * Logo vectoriel officiel Delta-Events
 * Symbole géométrique : Delta (Δ) stylisé combinant sommet montagneux, sentier d'aventure et soleil levant.
 */
export function DeltaLogoMark({ className = 'w-10 h-10', shadow = true }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `deltaBg-${uid}`;
  const sunId = `deltaSun-${uid}`;
  const leftId = `deltaPeakLeft-${uid}`;
  const rightId = `deltaPeakRight-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} ${shadow ? 'drop-shadow-md' : ''} shrink-0`}
      aria-label="Delta-Events Logo"
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#064e3b" />
          <stop offset="50%" stopColor="#059669" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
        <linearGradient id={sunId} x1="38" y1="12" x2="50" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id={leftId} x1="14" y1="48" x2="34" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#d1fae5" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={rightId} x1="32" y1="16" x2="50" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a7f3d0" />
          <stop offset="100%" stopColor="#6ee7b7" stopOpacity="0.75" />
        </linearGradient>
      </defs>

      {/* Badge arrondi avec bordure subtile */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="15.25" stroke="white" strokeOpacity="0.22" strokeWidth="1.5" />

      {/* Halo subtil & soleil levant */}
      <circle cx="44.5" cy="19.5" r="5.5" fill={`url(#${sunId})`} />
      <circle cx="44.5" cy="19.5" r="8.5" fill="#fbbf24" fillOpacity="0.18" />

      {/* Delta (Δ) — Sommet principal (facette éclairée à gauche) */}
      <path
        d="M31.5 14.5L13.5 47.5H26.5L32.8 35.8L31.5 14.5Z"
        fill={`url(#${leftId})`}
      />

      {/* Delta (Δ) — Facette droite ombrée + sommet secondaire */}
      <path
        d="M31.5 14.5L32.8 35.8L39 47.5H50.5L31.5 14.5Z"
        fill={`url(#${rightId})`}
      />

      {/* Sentier d'aventure / rivière sinueuse découpée au centre du Delta */}
      <path
        d="M27.2 47.5C29.4 42.6 31.8 39.2 35.2 36.2C32.2 39.8 32.8 43.2 35.8 47.5H27.2Z"
        fill="#064e3b"
      />

      {/* Ligne d'horizon dorée en base du Delta */}
      <path
        d="M16 51.5H48"
        stroke="#fde68a"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
    </svg>
  );
}

/**
 * Logo complet avec typographie stylée (variante claire ou sombre)
 */
export default function DeltaLogo({ dark = false, size = 'md', showTagline = true }) {
  const sizes = {
    sm: {
      mark: 'w-8 h-8 sm:w-9 sm:h-9',
      title: 'text-base sm:text-lg',
      tag: 'text-[8px] sm:text-[9.5px]'
    },
    md: {
      mark: 'w-9 h-9 sm:w-11 sm:h-11',
      title: 'text-base sm:text-xl',
      tag: 'text-[8px] sm:text-[10px]'
    },
    lg: {
      mark: 'w-12 h-12 sm:w-14 sm:h-14',
      title: 'text-xl sm:text-2xl',
      tag: 'text-[10px] sm:text-xs'
    }
  };
  const cfg = sizes[size] || sizes.md;

  return (
    <div className="inline-flex items-center gap-2 sm:gap-2.5 group select-none shrink-0">
      <div className="transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-2 shrink-0">
        <DeltaLogoMark className={cfg.mark} />
      </div>
      <div className="flex flex-col leading-none min-w-0">
        <div className="flex items-baseline whitespace-nowrap">
          <span
            className={`font-black tracking-tight ${cfg.title} ${
              dark ? 'text-white' : 'text-slate-900'
            }`}
          >
            DELTA
          </span>
          <span
            className={`font-extrabold tracking-tight ${cfg.title} bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 bg-clip-text text-transparent`}
          >
            -EVENTS
          </span>
        </div>
        {showTagline && (
          <span
            className={`${cfg.tag} font-semibold tracking-[0.08em] sm:tracking-[0.14em] uppercase mt-0.5 whitespace-nowrap ${
              dark ? 'text-emerald-300/80' : 'text-slate-400'
            }`}
          >
            Excursions &amp; Plein Air
          </span>
        )}
      </div>
    </div>
  );
}
