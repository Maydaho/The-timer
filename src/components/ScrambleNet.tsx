import { useMemo } from 'react';
import {
  CUBE_COLOR_HEX,
  CubeFaceName,
  FTO_COLOR_HEX,
  FTO_STICKER_SLOTS,
  FtoFaceName,
  simulate3x3Scramble,
  simulateFtoScramble,
} from '../core/scramble';
import { PuzzleEvent } from '../types/app';

interface ScrambleNetProps {
  event: PuzzleEvent;
  scramble: string;
  className?: string;
  showLabels?: boolean;
}

type Pt = readonly [number, number];

// Exact 2D vertex coordinates matching FTO_FACES[face].verts [v0, v1, v2] in CW order from outside.
// Front square (center = VF front apex): U top, R right, F bottom, L left.
// Back square (hinged across vertical edge R–BR, center = VB back apex): B top, BR left, D bottom, BL right.
const FRONT_TL: Pt = [22, 7];
const FRONT_TR: Pt = [90, 7];
const FRONT_BR: Pt = [90, 75];
const FRONT_BL: Pt = [22, 75];
const FRONT_APEX: Pt = [56, 41];

const BACK_TR: Pt = [102, 7];   // Hinged to FRONT_TR
const BACK_TL: Pt = [170, 7];
const BACK_BL: Pt = [170, 75];
const BACK_BR: Pt = [102, 75];  // Hinged to FRONT_BR
const BACK_APEX: Pt = [136, 41];

const FTO_NET_CORNERS: Record<FtoFaceName, readonly [Pt, Pt, Pt]> = {
  U: [FRONT_TL, FRONT_TR, FRONT_APEX],
  R: [FRONT_TR, FRONT_BR, FRONT_APEX],
  F: [FRONT_BR, FRONT_BL, FRONT_APEX],
  L: [FRONT_BL, FRONT_TL, FRONT_APEX],
  B: [BACK_TR, BACK_TL, BACK_APEX],
  BL: [BACK_TL, BACK_BL, BACK_APEX],
  D: [BACK_BL, BACK_BR, BACK_APEX],
  BR: [BACK_BR, BACK_TR, BACK_APEX],
};

function interpBary(corners: readonly [Pt, Pt, Pt], b: readonly [number, number, number]): Pt {
  return [
    corners[0][0] * b[0] + corners[1][0] * b[1] + corners[2][0] * b[2],
    corners[0][1] * b[0] + corners[1][1] * b[1] + corners[2][1] * b[2],
  ];
}

function faceCentroid(corners: readonly [Pt, Pt, Pt]): Pt {
  return [
    (corners[0][0] + corners[1][0] + corners[2][0]) / 3,
    (corners[0][1] + corners[1][1] + corners[2][1]) / 3,
  ];
}

function FtoScrambleNet({
  scramble,
  className,
  showLabels = false,
}: {
  scramble: string;
  className?: string;
  showLabels?: boolean;
}) {
  const state = useMemo(() => simulateFtoScramble(scramble), [scramble]);

  return (
    <svg
      viewBox="0 0 192 90"
      className={className ?? 'w-full h-[76px]'}
      aria-label="FTO scramble preview net"
    >
      {FTO_STICKER_SLOTS.map((slot, idx) => {
        const corners = FTO_NET_CORNERS[slot.face];
        const p0 = interpBary(corners, slot.bary[0]);
        const p1 = interpBary(corners, slot.bary[1]);
        const p2 = interpBary(corners, slot.bary[2]);
        const colorKey = state[slot.face][slot.slotIndex];
        return (
          <polygon
            key={idx}
            points={`${p0[0].toFixed(1)},${p0[1].toFixed(1)} ${p1[0].toFixed(1)},${p1[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`}
            fill={FTO_COLOR_HEX[colorKey]}
            stroke="var(--ot-bg)"
            strokeWidth={showLabels ? '1.1' : '0.85'}
            strokeLinejoin="round"
          />
        );
      })}
      {/* Crisp outer square rims and face-boundary diagonals separating Front & Back halves */}
      <g fill="none" stroke="var(--ot-bg)" strokeWidth="1.9" strokeLinejoin="round">
        <polygon points="22,7 90,7 90,75 22,75" />
        <line x1="22" y1="7" x2="90" y2="75" />
        <line x1="90" y1="7" x2="22" y2="75" />
        <polygon points="102,7 170,7 170,75 102,75" />
        <line x1="102" y1="7" x2="170" y2="75" />
        <line x1="170" y1="7" x2="102" y2="75" />
      </g>
      {showLabels &&
        (Object.entries(FTO_NET_CORNERS) as Array<[FtoFaceName, readonly [Pt, Pt, Pt]]>).map(
          ([face, corners]) => {
            const [cx, cy] = faceCentroid(corners);
            return (
              <g key={face} aria-hidden="true">
                <circle cx={cx} cy={cy} r="5.4" fill="rgba(10,10,14,0.74)" />
                <text
                  x={cx}
                  y={cy + 2.0}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="5.2"
                  fontWeight="700"
                  fontFamily="var(--ot-ui-font)"
                >
                  {face}
                </text>
              </g>
            );
          },
        )}
      <text
        x="56"
        y="85.5"
        textAnchor="middle"
        fill="var(--ot-text-muted)"
        fontSize="6.5"
        fontFamily="var(--ot-ui-font)"
      >
        Front
      </text>
      <text
        x="136"
        y="85.5"
        textAnchor="middle"
        fill="var(--ot-text-muted)"
        fontSize="6.5"
        fontFamily="var(--ot-ui-font)"
      >
        Back
      </text>
    </svg>
  );
}

const CUBE_FACE_POS: ReadonlyArray<{ face: CubeFaceName; x: number; y: number }> = [
  { face: 'U', x: 58, y: 3 },
  { face: 'L', x: 30, y: 31 },
  { face: 'F', x: 58, y: 31 },
  { face: 'R', x: 86, y: 31 },
  { face: 'B', x: 114, y: 31 },
  { face: 'D', x: 58, y: 59 },
];

function Cube3x3ScrambleNet({
  scramble,
  className,
  showLabels = false,
}: {
  scramble: string;
  className?: string;
  showLabels?: boolean;
}) {
  const state = useMemo(() => simulate3x3Scramble(scramble), [scramble]);
  const cell = 8;
  const gap = 1;
  const faceSize = cell * 3 + gap * 2;

  return (
    <svg
      viewBox="0 0 170 88"
      className={className ?? 'w-full h-[76px]'}
      aria-label="3x3 scramble preview net"
    >
      {CUBE_FACE_POS.map(({ face, x, y }) => {
        const stickers = state[face];
        return (
          <g key={face} transform={`translate(${x}, ${y})`}>
            {stickers.map((colorKey, idx) => {
              const col = idx % 3;
              const row = Math.floor(idx / 3);
              return (
                <rect
                  key={idx}
                  x={col * (cell + gap)}
                  y={row * (cell + gap)}
                  width={cell}
                  height={cell}
                  rx="1.2"
                  fill={CUBE_COLOR_HEX[colorKey]}
                />
              );
            })}
            {showLabels && (
              <g aria-hidden="true">
                <rect
                  x={faceSize / 2 - 4.2}
                  y={faceSize / 2 - 4.2}
                  width="8.4"
                  height="8.4"
                  rx="2"
                  fill="rgba(10,10,14,0.72)"
                />
                <text
                  x={faceSize / 2}
                  y={faceSize / 2 + 2.2}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="6"
                  fontWeight="700"
                  fontFamily="var(--ot-ui-font)"
                >
                  {face}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function ScrambleNet({ event, scramble, className, showLabels = false }: ScrambleNetProps) {
  return event === 'fto' ? (
    <FtoScrambleNet scramble={scramble} className={className} showLabels={showLabels} />
  ) : (
    <Cube3x3ScrambleNet scramble={scramble} className={className} showLabels={showLabels} />
  );
}
