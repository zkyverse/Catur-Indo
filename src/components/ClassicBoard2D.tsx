import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { FILES, RANKS, squareToCoords } from '../game/chessRules';
import type {
  ExecutedMoveVisual,
  LegalTargetInfo,
  PieceColor,
  PieceType,
} from '../game/types';
import { PieceGlyphSvg } from './RankBadge';

export interface ClassicBoard2DProps {
  fen: string;
  selectedSquare: string | null;
  legalTargets: LegalTargetInfo[];
  lastMove: { from: string; to: string } | null;
  lastExecutedMove: ExecutedMoveVisual | null;
  hintMove: { from: string; to: string } | null;
  checkedKingSquare: string | null;
  boardFlipped: boolean;
  onSquareClick: (square: string) => void;
}

interface SlideEntry {
  dxCells: number;
  dyCells: number;
}

function squareToGrid(
  square: string,
  flipped: boolean,
): { row: number; col: number } {
  const { file, rank } = squareToCoords(square);
  const col = flipped ? 7 - file : file;
  const row = flipped ? rank : 7 - rank;
  return { row, col };
}

export const ClassicBoard2D = memo(function ClassicBoard2D({
  fen,
  selectedSquare,
  legalTargets,
  lastMove,
  lastExecutedMove,
  hintMove,
  checkedKingSquare,
  boardFlipped,
  onSquareClick,
}: ClassicBoard2DProps) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const boardMatrix = useMemo(() => chess.board(), [chess]);

  // Smooth gliding piece animation (380ms visible glide matching 3D feel)
  const [slideMap, setSlideMap] = useState<Record<string, SlideEntry>>({});
  const [slideActive, setSlideActive] = useState(false);
  const [capturePulseSq, setCapturePulseSq] = useState<string | null>(null);
  const lastAnimKeyRef = useRef('');

  useEffect(() => {
    if (!lastExecutedMove || lastExecutedMove.fen !== fen) return;
    const key = `${lastExecutedMove.fen}|${lastExecutedMove.san}`;
    if (key === lastAnimKeyRef.current) return;
    lastAnimKeyRef.current = key;

    const fromGrid = squareToGrid(lastExecutedMove.from, boardFlipped);
    const toGrid = squareToGrid(lastExecutedMove.to, boardFlipped);
    const nextMap: Record<string, SlideEntry> = {
      [lastExecutedMove.to]: {
        dxCells: fromGrid.col - toGrid.col,
        dyCells: fromGrid.row - toGrid.row,
      },
    };

    // Animate Rook glide cleanly on castling too
    if (lastExecutedMove.isCastle) {
      const rankChar = lastExecutedMove.color === 'w' ? '1' : '8';
      const rookFrom =
        lastExecutedMove.isCastle === 'k' ? `h${rankChar}` : `a${rankChar}`;
      const rookTo =
        lastExecutedMove.isCastle === 'k' ? `f${rankChar}` : `d${rankChar}`;
      const rf = squareToGrid(rookFrom, boardFlipped);
      const rt = squareToGrid(rookTo, boardFlipped);
      nextMap[rookTo] = {
        dxCells: rf.col - rt.col,
        dyCells: rf.row - rt.row,
      };
    }

    setSlideActive(false);
    setSlideMap(nextMap);

    let pulseTimer: number | undefined;
    if (lastExecutedMove.captured) {
      setCapturePulseSq(lastExecutedMove.to);
      pulseTimer = window.setTimeout(() => setCapturePulseSq(null), 420);
    }

    // Guarantee initial offset frame paints before triggering 380ms GPU transform transition
    let innerTimer: number | undefined;
    const outerRaf = requestAnimationFrame(() => {
      innerTimer = window.setTimeout(() => {
        setSlideActive(true);
      }, 16);
    });

    const clearSlide = window.setTimeout(() => {
      setSlideMap({});
      setSlideActive(false);
    }, 430);

    return () => {
      cancelAnimationFrame(outerRaf);
      if (innerTimer) window.clearTimeout(innerTimer);
      if (pulseTimer) window.clearTimeout(pulseTimer);
      window.clearTimeout(clearSlide);
    };
  }, [lastExecutedMove, fen, boardFlipped]);

  const legalMap = useMemo(() => {
    const m = new Map<string, LegalTargetInfo>();
    for (const t of legalTargets) {
      m.set(t.to, t);
    }
    return m;
  }, [legalTargets]);

  const displayFiles = useMemo(
    () => (boardFlipped ? [...FILES].reverse() : [...FILES]),
    [boardFlipped],
  );
  const displayRanks = useMemo(
    () => (boardFlipped ? [...RANKS] : [...RANKS].reverse()),
    [boardFlipped],
  );

  return (
    <div
      data-testid="classic-board-2d"
      className="fixed inset-0 flex items-center justify-center p-2 sm:p-4 pt-16 pb-20 sm:pt-20 sm:pb-24"
      style={{
        background:
          'radial-gradient(circle at 50% 45%, #19243b 0%, #0d1320 56%, #070a11 100%)',
      }}
    >
      {/* Craftsman Walnut & Brass Tournament Frame with External Coordinate Rails */}
      <div
        className="relative rounded-2xl border-2 border-[#e5b864]/65 shadow-[0_26px_75px_rgba(0,0,0,0.88)] flex flex-col"
        style={{
          width: 'min(95vw, 68vh, 660px)',
          height: 'min(95vw, 68vh, 660px)',
          background:
            'linear-gradient(150deg, #432919 0%, #2a180d 52%, #190e07 100%)',
          boxShadow:
            '0 26px 75px rgba(0,0,0,0.88), inset 0 1px 0 rgba(254, 240, 138, 0.35), inset 0 -2px 6px rgba(0,0,0,0.75)',
        }}
      >
        {/* Top File Coordinate Rail */}
        <div className="h-[18px] sm:h-[22px] px-[18px] sm:px-[22px] grid grid-cols-8 items-center shrink-0">
          {displayFiles.map((f) => (
            <span
              key={`top-${f}`}
              className="text-center text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#d9b878]/75 select-none"
            >
              {f}
            </span>
          ))}
        </div>

        {/* Middle Row: Left Rank Rail + 8x8 Inlaid Wood Grid + Right Rank Rail */}
        <div className="flex-1 flex min-h-0">
          {/* Left Rank Rail */}
          <div className="w-[18px] sm:w-[22px] grid grid-rows-8 items-center shrink-0">
            {displayRanks.map((r) => (
              <span
                key={`left-${r}`}
                className="text-center text-[9px] sm:text-[10px] font-bold text-[#e5c37a] select-none tabular-nums"
              >
                {r}
              </span>
            ))}
          </div>

          {/* 8x8 Inlaid Tournament Squares */}
          <div
            className="relative flex-1 h-full rounded-lg overflow-hidden border border-[#f5c451]/45 grid grid-cols-8 grid-rows-8 select-none"
            style={{
              boxShadow:
                'inset 0 0 0 1.5px #140b06, 0 4px 18px rgba(0,0,0,0.6)',
            }}
          >
            {displayRanks.map((rankChar) =>
              displayFiles.map((fileChar) => {
                const sq = `${fileChar}${rankChar}` as Square;
                const { file, rank } = squareToCoords(sq);
                const isLight = (file + rank) % 2 === 1;
                const piece = boardMatrix[7 - rank]?.[file] ?? null;
                const isSelected = selectedSquare === sq;
                const isLastFrom = lastMove?.from === sq;
                const isLastTo = lastMove?.to === sq;
                const isHint = hintMove?.from === sq || hintMove?.to === sq;
                const isCheck = checkedKingSquare === sq;
                const target = legalMap.get(sq);
                const slide = slideMap[sq];
                const isSliding = Boolean(slide);
                const isCapturePulse = capturePulseSq === sq;

                return (
                  <button
                    key={sq}
                    type="button"
                    data-square={sq}
                    onClick={() => onSquareClick(sq)}
                    aria-label={`Petak ${sq}`}
                    className="relative w-full h-full flex items-center justify-center focus:outline-none cursor-pointer touch-manipulation"
                    style={{
                      backgroundColor: isLight ? '#ecd6b3' : '#9f6c44',
                      boxShadow: isLight
                        ? 'inset 0 1px 0 rgba(255,250,240,0.45)'
                        : 'inset 0 1px 0 rgba(255,235,205,0.12)',
                    }}
                  >
                    {/* Subtle Classic Last-Move Square Tint (no arrow) */}
                    {(isLastFrom || isLastTo) && (
                      <span
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          backgroundColor: isLastTo
                            ? 'rgba(245, 196, 65, 0.44)'
                            : 'rgba(245, 196, 65, 0.28)',
                        }}
                      />
                    )}

                    {/* Selected Square Highlight */}
                    {isSelected && (
                      <span
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          backgroundColor: 'rgba(245, 158, 11, 0.56)',
                          boxShadow: 'inset 0 0 0 2.5px #fef08a',
                        }}
                      />
                    )}

                    {/* Hint Square Highlight */}
                    {isHint && (
                      <span
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          backgroundColor: 'rgba(56, 189, 248, 0.42)',
                          boxShadow: 'inset 0 0 0 2px #38bdf8',
                        }}
                      />
                    )}

                    {/* King in Check Glow */}
                    {isCheck && (
                      <span
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(239,68,68,0.92) 0%, rgba(185,28,28,0.58) 68%, transparent 100%)',
                        }}
                      />
                    )}

                    {/* Capture Impact Ring */}
                    {isCapturePulse && (
                      <span className="absolute inset-1 rounded-full border-[3px] border-[#fde68a] animate-ping pointer-events-none opacity-85" />
                    )}

                    {/* Staunton Piece SVG with Smooth Visible Glide Animation */}
                    {piece && (
                      <span
                        className={`relative ${
                          isSliding ? 'z-30' : 'z-10'
                        } w-[86%] h-[86%] flex items-center justify-center pointer-events-none`}
                        style={{
                          willChange: isSliding ? 'transform, filter' : undefined,
                          transform: isSliding
                            ? slideActive
                              ? 'translate3d(0, 0, 0) scale(1)'
                              : `translate3d(${slide.dxCells * 100}%, ${slide.dyCells * 100}%, 0) scale(1.13)`
                            : isSelected
                              ? 'translate3d(0, -5%, 0) scale(1.07)'
                              : 'translate3d(0, 0, 0) scale(1)',
                          transition: isSliding
                            ? 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1), filter 380ms ease-out'
                            : 'transform 140ms ease-out',
                          filter: isSliding && !slideActive
                            ? 'drop-shadow(0 10px 12px rgba(0,0,0,0.68))'
                            : piece.color === 'w'
                              ? 'drop-shadow(0 3px 3px rgba(0,0,0,0.42))'
                              : 'drop-shadow(0 3px 4px rgba(0,0,0,0.55))',
                        }}
                      >
                        <PieceGlyphSvg
                          type={piece.type as PieceType}
                          color={piece.color as PieceColor}
                          size={64}
                          fluid
                        />
                      </span>
                    )}

                    {/* Legal Move Indicators */}
                    {target && !target.isCapture && (
                      <span
                        className="relative z-20 w-[28%] h-[28%] rounded-full pointer-events-none shadow-[0_1px_4px_rgba(0,0,0,0.35)]"
                        style={{
                          backgroundColor: 'rgba(16, 185, 129, 0.78)',
                          border: '1.5px solid rgba(255,255,255,0.45)',
                        }}
                      />
                    )}
                    {target && target.isCapture && (
                      <span
                        className="absolute inset-[7%] z-20 rounded-full border-[3.5px] sm:border-[4.5px] pointer-events-none"
                        style={{
                          borderColor: 'rgba(244, 63, 94, 0.88)',
                          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.25)',
                        }}
                      />
                    )}
                  </button>
                );
              }),
            )}
          </div>

          {/* Right Rank Rail */}
          <div className="w-[18px] sm:w-[22px] grid grid-rows-8 items-center shrink-0">
            {displayRanks.map((r) => (
              <span
                key={`right-${r}`}
                className="text-center text-[9px] sm:text-[10px] font-bold text-[#d9b878]/75 select-none tabular-nums"
              >
                {r}
              </span>
            ))}
          </div>
        </div>

        {/* Bottom File Coordinate Rail */}
        <div className="h-[18px] sm:h-[22px] px-[18px] sm:px-[22px] grid grid-cols-8 items-center shrink-0">
          {displayFiles.map((f) => (
            <span
              key={`bot-${f}`}
              className="text-center text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-[#e5c37a] select-none"
            >
              {f}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
});
