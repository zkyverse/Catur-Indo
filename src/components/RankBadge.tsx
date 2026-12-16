import type { RankTier } from '../game/types';

export function RankBadgeSvg({
  rank,
  size = 36,
}: {
  rank: RankTier;
  size?: number;
}) {
  const c1 = rank.primaryColor;
  const c2 = rank.accentColor;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Shield Outer Silhouette */}
      <path
        d="M20 3L34 8.5V19.5C34 28.2 27.9 34.4 20 37C12.1 34.4 6 28.2 6 19.5V8.5L20 3Z"
        fill="#151922"
        stroke={c1}
        strokeWidth="2.2"
      />
      {/* Inner Facet */}
      <path
        d="M20 6L30.5 10.2V19.2C30.5 26 25.8 30.9 20 33.2C14.2 30.9 9.5 26 9.5 19.2V10.2L20 6Z"
        fill={c2}
        fillOpacity="0.32"
        stroke={c1}
        strokeOpacity="0.55"
        strokeWidth="1"
      />
      {/* Tier-Specific Chess Emblem */}
      {rank.tierIndex === 0 && (
        // Pion Perunggu
        <g fill={c1}>
          <circle cx="20" cy="14" r="3.4" />
          <path d="M16 25L18 17.5H22L24 25H16Z" />
          <rect x="14" y="25.5" width="12" height="2.6" rx="1" />
        </g>
      )}
      {rank.tierIndex === 1 && (
        // Kuda Perak
        <path
          d="M15 26.5H25V24H17.5C18.5 21.5 22 20.5 23.5 18C24.5 16.3 23.5 13 21 12L19 10.5L18.2 12.6C15.8 13.5 14.5 15.8 14.5 18.2L17.5 18.8C17.2 20.5 15.6 22 15 24V26.5Z"
          fill={c1}
        />
      )}
      {rank.tierIndex === 2 && (
        // Benteng Emas
        <path
          d="M14.5 12H17V14.5H19V12H21V14.5H23V12H25.5V16.5L23.8 18V24.5H25.5V27H14.5V24.5H16.2V18L14.5 16.5V12Z"
          fill={c1}
        />
      )}
      {rank.tierIndex === 3 && (
        // Menteri Zamrud
        <g fill={c1}>
          <circle cx="20" cy="11.5" r="2" />
          <path d="M20 14C17 16 15.8 19.5 17 22.8H23C24.2 19.5 23 16 20 14ZM18.8 17.5L21.8 20.2L20.8 21.2L17.8 18.5L18.8 17.5Z" />
          <rect x="15" y="24" width="10" height="2.6" rx="1" />
        </g>
      )}
      {rank.tierIndex === 4 && (
        // Ratu Safir
        <g fill={c1}>
          <circle cx="13.5" cy="14" r="1.4" />
          <circle cx="20" cy="11.5" r="1.7" />
          <circle cx="26.5" cy="14" r="1.4" />
          <path d="M14 16L17.2 20.2L20 14.2L22.8 20.2L26 16L24.2 25.5H15.8L14 16Z" />
          <rect x="15" y="26.5" width="10" height="2.2" rx="1" />
        </g>
      )}
      {rank.tierIndex === 5 && (
        // Raja Berlian
        <g fill={c1}>
          <rect x="19.1" y="9.5" width="1.8" height="5.5" rx="0.6" />
          <rect x="17.3" y="11.2" width="5.4" height="1.8" rx="0.6" />
          <path d="M14 17.5L17.5 19.5L20 15.5L22.5 19.5L26 17.5L24 25.5H16L14 17.5Z" />
          <rect x="14.8" y="26.5" width="10.4" height="2.4" rx="1" />
        </g>
      )}
      {rank.tierIndex >= 6 && (
        // Grandmaster Agung
        <g fill={c1}>
          <path d="M12 16L16.2 19.5L20 12L23.8 19.5L28 16L25.5 25.5H14.5L12 16Z" />
          <circle cx="20" cy="10.2" r="1.8" fill="#fef08a" />
          <rect x="14" y="26.5" width="12" height="2.6" rx="1" />
        </g>
      )}
    </svg>
  );
}

export function CreatorBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      title="Pembuat Resmi Game Catur Nusantara 3D"
      className={`inline-flex items-center gap-1 rounded border border-[#f5c451]/75 bg-[#231908] text-[#fef08a] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 shadow-sm ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px] sm:text-[11px]'
      }`}
    >
      <svg
        width={compact ? 11 : 13}
        height={compact ? 11 : 13}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M12 2L19 5.5V11.5C19 16.4 16 20.4 12 22C8 20.4 5 16.4 5 11.5V5.5L12 2Z"
          fill="#451a03"
          stroke="#f5c451"
          strokeWidth="1.8"
        />
        <path
          d="M7.5 14.5L9 9.5L12 12L15 9.5L16.5 14.5H7.5Z"
          fill="#fef08a"
        />
        <circle cx="12" cy="7.3" r="1.1" fill="#38bdf8" />
        <rect x="8.2" y="15.7" width="7.6" height="1.6" rx="0.6" fill="#f5c451" />
      </svg>
      <span>{compact ? 'Pembuat' : 'Pembuat Game'}</span>
    </span>
  );
}

export function GameTitleCrestSvg() {
  return (
    <svg
      width="74"
      height="74"
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="40" cy="40" r="36" fill="#171b24" stroke="#d4a652" strokeWidth="2.5" />
      <circle cx="40" cy="40" r="30" stroke="#d4a652" strokeOpacity="0.35" strokeWidth="1" />
      {/* Crown & Cross */}
      <rect x="38.5" y="14" width="3" height="9" rx="1" fill="#f5c451" />
      <rect x="35.5" y="17" width="9" height="3" rx="1" fill="#f5c451" />
      {/* Sculpted Royal King + Knight Silhouette */}
      <path
        d="M24 56H56V60H24V56ZM26.5 54L24 31L33 37L40 25L47 37L56 31L53.5 54H26.5Z"
        fill="#f4ead8"
        stroke="#d4a652"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="44" r="3.5" fill="#d4a652" />
    </svg>
  );
}

export function PieceGlyphSvg({
  type,
  color,
  size = 18,
}: {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: 'w' | 'b';
  size?: number;
}) {
  const fill = color === 'w' ? '#f4ead8' : '#232833';
  const stroke = color === 'w' ? '#7a5c2e' : '#d4a652';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {type === 'p' && (
        <path
          d="M12 5a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 12 5Zm-3 12 1.6-5.5h2.8L15 17H9Zm-1.5 1.5h9v2h-9v-2Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.2"
        />
      )}
      {type === 'r' && (
        <path
          d="M7 5h2.2v2h1.8V5h2v2h1.8V5H17v4l-1.3 1.4V17H17v2.5H7V17h1.3v-6.6L7 9V5Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.2"
        />
      )}
      {type === 'n' && (
        <path
          d="M8 19.5h8.5V17H10c1-2.2 4.2-3 5.2-5.4.8-1.7-.2-4.6-2.4-5.4L11 4.5 10.3 6.6C8.1 7.4 7 9.6 7 11.8l2.7.5c-.3 1.7-1.7 3-1.7 4.7v2.5Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.2"
        />
      )}
      {type === 'b' && (
        <path
          d="M12 3.8a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2Zm0 4c-2.6 1.8-3.6 5-2.4 8h4.8c1.2-3 .2-6.2-2.4-8Zm-4.5 9.5h9v2.2h-9v-2.2Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.2"
        />
      )}
      {type === 'q' && (
        <path
          d="M5.5 8.5 9.5 12 12 6.5 14.5 12l4-3.5L16.5 17h-9L5.5 8.5Zm2 10h9v2h-9v-2Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.2"
        />
      )}
      {type === 'k' && (
        <path
          d="M11.2 4h1.6v2.2H15v1.5h-2.2v1.6h-1.6V7.7H9V6.2h2.2V4Zm-4.2 6.2 3 1.8L12 9l2 3 3-1.8-1.5 6.8h-7L7 10.2Zm1 8.3h8v2H8v-2Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.2"
        />
      )}
    </svg>
  );
}
