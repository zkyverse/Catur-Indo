import { useState } from 'react';
import { getPresetAvatarMeta } from '../game/avatarHelper';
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
        <g fill={c1}>
          <circle cx="20" cy="14" r="3.4" />
          <path d="M16 25L18 17.5H22L24 25H16Z" />
          <rect x="14" y="25.5" width="12" height="2.6" rx="1" />
        </g>
      )}
      {rank.tierIndex === 1 && (
        <path
          d="M15 26.5H25V24H17.5C18.5 21.5 22 20.5 23.5 18C24.5 16.3 23.5 13 21 12L19 10.5L18.2 12.6C15.8 13.5 14.5 15.8 14.5 18.2L17.5 18.8C17.2 20.5 15.6 22 15 24V26.5Z"
          fill={c1}
        />
      )}
      {rank.tierIndex === 2 && (
        <path
          d="M14.5 12H17V14.5H19V12H21V14.5H23V12H25.5V16.5L23.8 18V24.5H25.5V27H14.5V24.5H16.2V18L14.5 16.5V12Z"
          fill={c1}
        />
      )}
      {rank.tierIndex === 3 && (
        <g fill={c1}>
          <circle cx="20" cy="11.5" r="2" />
          <path d="M20 14C17 16 15.8 19.5 17 22.8H23C24.2 19.5 23 16 20 14ZM18.8 17.5L21.8 20.2L20.8 21.2L17.8 18.5L18.8 17.5Z" />
          <rect x="15" y="24" width="10" height="2.6" rx="1" />
        </g>
      )}
      {rank.tierIndex === 4 && (
        <g fill={c1}>
          <circle cx="13.5" cy="14" r="1.4" />
          <circle cx="20" cy="11.5" r="1.7" />
          <circle cx="26.5" cy="14" r="1.4" />
          <path d="M14 16L17.2 20.2L20 14.2L22.8 20.2L26 16L24.2 25.5H15.8L14 16Z" />
          <rect x="15" y="26.5" width="10" height="2.2" rx="1" />
        </g>
      )}
      {rank.tierIndex === 5 && (
        <g fill={c1}>
          <rect x="19.1" y="9.5" width="1.8" height="5.5" rx="0.6" />
          <rect x="17.3" y="11.2" width="5.4" height="1.8" rx="0.6" />
          <path d="M14 17.5L17.5 19.5L20 15.5L22.5 19.5L26 17.5L24 25.5H16L14 17.5Z" />
          <rect x="14.8" y="26.5" width="10.4" height="2.4" rx="1" />
        </g>
      )}
      {rank.tierIndex >= 6 && (
        <g fill={c1}>
          <path d="M12 16L16.2 19.5L20 12L23.8 19.5L28 16L25.5 25.5H14.5L12 16Z" />
          <circle cx="20" cy="10.2" r="1.8" fill="#fef08a" />
          <rect x="14" y="26.5" width="12" height="2.6" rx="1" />
        </g>
      )}
    </svg>
  );
}

/**
 * Player avatar medallion: shows custom uploaded photo, Google photo, or preset crest,
 * falling back cleanly to the player's RankBadgeSvg if unset or failed to load.
 */
export function PlayerAvatar({
  photoUrl,
  rank,
  size = 36,
  alt = 'Foto Profil',
}: {
  photoUrl?: string;
  rank: RankTier;
  size?: number;
  alt?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const preset = getPresetAvatarMeta(photoUrl);

  if (preset) {
    return (
      <div
        className="relative shrink-0 rounded-full p-[2px] flex items-center justify-center shadow-md"
        style={{
          width: size,
          height: size,
          background: `linear-gradient(135deg, #fef08a 0%, ${preset.ringColor} 60%, #92400e 100%)`,
        }}
      >
        <div
          className="w-full h-full rounded-full flex items-center justify-center overflow-hidden"
          style={{ background: preset.bgGradient }}
        >
          {preset.glyph === 'logo' ? (
            <img
              src="/pwa-192x192.png"
              alt={alt}
              className="w-full h-full object-cover"
            />
          ) : preset.glyph === 'crown' ? (
            <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 17L6.5 8L12 12.5L17.5 8L20 17H4Z" fill="#fde68a" stroke="#d97706" strokeWidth="1.2" />
              <rect x="5" y="18.2" width="14" height="2.2" rx="1" fill="#fbbf24" />
            </svg>
          ) : (
            <PieceGlyphSvg
              type={preset.glyph === 'king' ? 'k' : preset.glyph === 'queen' ? 'q' : preset.glyph === 'knight' ? 'n' : 'r'}
              color="w"
              size={Math.round(size * 0.65)}
            />
          )}
        </div>
      </div>
    );
  }

  if (photoUrl && !imgFailed) {
    return (
      <div
        className="relative shrink-0 rounded-full p-[2px] shadow-[0_0_12px_rgba(245,196,81,0.35)]"
        style={{
          width: size,
          height: size,
          background: 'linear-gradient(135deg, #fef08a 0%, #f59e0b 55%, #92400e 100%)',
        }}
      >
        <img
          src={photoUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full rounded-full object-cover bg-[#0f172a]"
        />
      </div>
    );
  }

  return <RankBadgeSvg rank={rank} size={size} />;
}

/**
 * Luxury engraved Chairman emblem exclusive to the verified game creator/owner.
 */
export function CreatorBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      title="Chairman Resmi Catur Nusantara 3D"
      className={`relative inline-flex items-center gap-1.5 rounded-md border border-[#fde68a]/85 font-extrabold uppercase whitespace-nowrap shrink-0 overflow-hidden ${
        compact
          ? 'px-1.5 py-[2px] text-[9px] tracking-[0.12em]'
          : 'px-2.5 py-[3px] text-[10px] sm:text-[11px] tracking-[0.16em]'
      }`}
      style={{
        fontFamily: "'Cinzel', Georgia, serif",
        background:
          'linear-gradient(135deg, #2c1e06 0%, #140d04 42%, #3a2608 74%, #1a1104 100%)',
        boxShadow:
          'inset 0 1px 0 rgba(254, 240, 138, 0.7), inset 0 -1px 0 rgba(146, 64, 14, 0.9), 0 0 14px rgba(245, 196, 81, 0.35)',
      }}
    >
      {/* Engraved Filigree Crest SVG */}
      <svg
        width={compact ? 14 : 17}
        height={compact ? 14 : 17}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer Laurel Wreath */}
        <path
          d="M7.5 22.5C4.5 19.2 4 14 6.2 9.8M24.5 22.5C27.5 19.2 28 14 25.8 9.8"
          stroke="#fbbf24"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M9.5 25.2C12 26.8 14 27.2 16 27.2C18 27.2 20 26.8 22.5 25.2"
          stroke="#fde68a"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Royal Shield & Crown */}
        <path
          d="M16 4.5L23.5 7.8V14.6C23.5 19.8 20.3 23.6 16 25.3C11.7 23.6 8.5 19.8 8.5 14.6V7.8L16 4.5Z"
          fill="#1b1204"
          stroke="#fde68a"
          strokeWidth="1.4"
        />
        <path
          d="M10.8 16.5L12.4 10.6L16 13.4L19.6 10.6L21.2 16.5H10.8Z"
          fill="#fef08a"
          stroke="#b45309"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        <rect x="11.2" y="17.6" width="9.6" height="1.8" rx="0.6" fill="#f59e0b" />
        {/* Faceted Emerald/Sapphire Crest Gem */}
        <polygon points="16,7.2 17.5,8.8 16,10.4 14.5,8.8" fill="#38bdf8" />
      </svg>

      <span
        className="bg-clip-text text-transparent"
        style={{
          backgroundImage:
            'linear-gradient(180deg, #fffbeb 0%, #fde68a 45%, #f59e0b 85%, #d97706 100%)',
          filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.95))',
        }}
      >
        Chairman
      </span>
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
      <rect x="38.5" y="14" width="3" height="9" rx="1" fill="#f5c451" />
      <rect x="35.5" y="17" width="9" height="3" rx="1" fill="#f5c451" />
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

/**
 * Refined Staunton Chess Piece SVGs (45x45 viewBox) designed for crisp tournament clarity
 * at both small captured-material badge sizes (13px) and full 2D Classic board size (64px+).
 */
export function PieceGlyphSvg({
  type,
  color,
  size = 18,
  fluid = false,
}: {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: 'w' | 'b';
  size?: number;
  fluid?: boolean;
}) {
  const isWhite = color === 'w';
  const fill = isWhite ? '#fdf8eb' : '#1b202b';
  const accentFill = isWhite ? '#efe3c6' : '#2d3547';
  const stroke = isWhite ? '#3b2614' : '#e7be6a';
  const detailStroke = isWhite ? '#5c3d22' : '#f5cf7a';

  return (
    <svg
      width={fluid ? '100%' : size}
      height={fluid ? '100%' : size}
      viewBox="0 0 45 45"
      aria-hidden="true"
    >
      {type === 'p' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M22.5 9.2a4.3 4.3 0 1 1 0 8.6 4.3 4.3 0 0 1 0-8.6Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
          <path
            d="M17.2 18.6c1.6-1.1 9-1.1 10.6 0l-1.9 2.6c1.6 3.2 2.4 6.1 4.1 9.4H15c1.7-3.3 2.5-6.2 4.1-9.4l-1.9-2.6Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
          <rect
            x="12.5"
            y="30.6"
            width="20"
            height="3.6"
            rx="1.5"
            fill={accentFill}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <rect
            x="10.5"
            y="34.2"
            width="24"
            height="3.4"
            rx="1.6"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
        </g>
      )}

      {type === 'r' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M12.5 9h4.2v3.3h3.7V9h4.2v3.3h3.7V9h4.2v6.6l-3 2.5v11.7l2.2 2.4H13.3l2.2-2.4V18.1l-3-2.5V9Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
          <path d="M15.6 18.1h13.8M15.6 29.6h13.8" stroke={detailStroke} strokeWidth="1.4" />
          <rect
            x="11"
            y="32.2"
            width="23"
            height="3"
            rx="1.2"
            fill={accentFill}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <rect
            x="9.5"
            y="35.2"
            width="26"
            height="3.3"
            rx="1.5"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
        </g>
      )}

      {type === 'n' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M21.2 8.2c.8-1.4 2.4-2.1 3.7-2.2l-.4 3.1c4.5 1.1 8.5 5.4 8.7 12.2.2 4.3-1 7.6-1.9 10.7H14.2c0-4.2 3.1-6.5 5.6-9.1-1.9.3-3.6 1.2-5.4 1.6-1.6.4-3-.7-3.4-2.2-.3-1.2.4-2.5 1.4-3.4l3.5-3.4c.8-2.4 2.6-4.7 5.3-5.3Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
          <circle cx="17.8" cy="14.5" r="1.15" fill={detailStroke} />
          <path
            d="M24.2 11.4c3.5 2.4 5.4 6.9 4.8 14.2"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.5"
          />
          <rect
            x="11"
            y="32"
            width="23"
            height="3"
            rx="1.2"
            fill={accentFill}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <rect
            x="9.5"
            y="35"
            width="26"
            height="3.4"
            rx="1.5"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
        </g>
      )}

      {type === 'b' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle
            cx="22.5"
            cy="7.5"
            r="2.4"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <path
            d="M22.5 10.5c-5.4 3.4-7.4 9.1-5.8 15.2.6 2.1 1.6 3.8 2.2 5.4h7.2c.6-1.6 1.6-3.3 2.2-5.4 1.6-6.1-.4-11.8-5.8-15.2Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
          <path d="M19.8 18.2l5.4 5.4M22.5 17v6.2M19.4 20.1h6.2" stroke={detailStroke} strokeWidth="1.5" />
          <rect
            x="12"
            y="31.2"
            width="21"
            height="3.1"
            rx="1.3"
            fill={accentFill}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <rect
            x="10"
            y="34.5"
            width="25"
            height="3.5"
            rx="1.5"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
        </g>
      )}

      {type === 'q' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <circle cx="9.2" cy="13.2" r="1.9" fill={fill} stroke={stroke} strokeWidth="1.6" />
          <circle cx="15.4" cy="9.8" r="1.9" fill={fill} stroke={stroke} strokeWidth="1.6" />
          <circle cx="22.5" cy="8.2" r="2.1" fill={fill} stroke={stroke} strokeWidth="1.6" />
          <circle cx="29.6" cy="9.8" r="1.9" fill={fill} stroke={stroke} strokeWidth="1.6" />
          <circle cx="35.8" cy="13.2" r="1.9" fill={fill} stroke={stroke} strokeWidth="1.6" />
          <path
            d="M10.4 15.3l4.6 9.8 1.2-13.2 6.3 12.2 6.3-12.2 1.2 13.2 4.6-9.8-3.8 15.6H14.2l-3.8-15.6Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
          <path d="M14.5 28.4h16" stroke={detailStroke} strokeWidth="1.4" />
          <rect
            x="11.5"
            y="31"
            width="22"
            height="3.1"
            rx="1.3"
            fill={accentFill}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <rect
            x="9.5"
            y="34.4"
            width="26"
            height="3.6"
            rx="1.6"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
        </g>
      )}

      {type === 'k' && (
        <g strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M22.5 5.2v6.4M19.5 8h6"
            stroke={stroke}
            strokeWidth="2.3"
          />
          <path
            d="M19 14.5c0-2.6 7-2.6 7 0l-1.1 2.2c3.8-2.3 9.7-.9 9.3 4.2-.3 3.7-3.2 6.8-5.2 9.8H16c-2-3-4.9-6.1-5.2-9.8-.4-5.1 5.5-6.5 9.3-4.2L19 14.5Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
          <path
            d="M22.5 16.5v11.5M15.8 29h13.4"
            stroke={detailStroke}
            strokeWidth="1.45"
          />
          <rect
            x="11.5"
            y="31"
            width="22"
            height="3.1"
            rx="1.3"
            fill={accentFill}
            stroke={stroke}
            strokeWidth="1.8"
          />
          <rect
            x="9.5"
            y="34.4"
            width="26"
            height="3.6"
            rx="1.6"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.9"
          />
        </g>
      )}
    </svg>
  );
}
