import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

/**
 * Logo vectoriel officiel Delta-Events encapsulé sur un coussin blanc arrondi
 * pour une incrustation nette et 100 % scannable au centre des QR codes (niveau H = 30 %).
 */
const DELTA_QR_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 74 74" fill="none">
  <rect width="74" height="74" rx="18" fill="#ffffff"/>
  <g transform="translate(5 5)">
    <defs>
      <linearGradient id="bg" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#064e3b"/>
        <stop offset="50%" stop-color="#059669"/>
        <stop offset="100%" stop-color="#34d399"/>
      </linearGradient>
      <linearGradient id="sun" x1="38" y1="12" x2="50" y2="26" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fde68a"/>
        <stop offset="100%" stop-color="#f59e0b"/>
      </linearGradient>
      <linearGradient id="left" x1="14" y1="48" x2="34" y2="16" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="#d1fae5" stop-opacity="0.95"/>
      </linearGradient>
      <linearGradient id="right" x1="32" y1="16" x2="50" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#a7f3d0"/>
        <stop offset="100%" stop-color="#6ee7b7" stop-opacity="0.8"/>
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#bg)"/>
    <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="15.25" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.5"/>
    <circle cx="44.5" cy="19.5" r="8.5" fill="#fbbf24" fill-opacity="0.18"/>
    <circle cx="44.5" cy="19.5" r="5.5" fill="url(#sun)"/>
    <path d="M31.5 14.5L13.5 47.5H26.5L32.8 35.8L31.5 14.5Z" fill="url(#left)"/>
    <path d="M31.5 14.5L32.8 35.8L39 47.5H50.5L31.5 14.5Z" fill="url(#right)"/>
    <path d="M27.2 47.5C29.4 42.6 31.8 39.2 35.2 36.2C32.2 39.8 32.8 43.2 35.8 47.5H27.2Z" fill="#064e3b"/>
    <path d="M16 51.5H48" stroke="#fde68a" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.9"/>
  </g>
</svg>`;

const DELTA_QR_LOGO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(DELTA_QR_LOGO_SVG)}`;

export default function DeltaQrCode({ value, size = 122, className = '' }) {
  const logoSize = Math.round(size * 0.27);

  return (
    <QRCodeSVG
      value={value}
      size={size}
      level="H"
      bgColor="#ffffff"
      fgColor="#0f172a"
      marginSize={1}
      className={className}
      imageSettings={{
        src: DELTA_QR_LOGO_DATA_URI,
        height: logoSize,
        width: logoSize,
        excavate: true
      }}
    />
  );
}
