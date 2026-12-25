import { useId } from 'react';
import { VpsLayoutType, VpsPatternType, VpsStimulusCard, VpsStyledShape } from '../types';
import { VPS_COLOR_HEX } from '../data/vpsProtocol';

interface VpsStimulusSvgProps {
  card: VpsStimulusCard;
  width?: number;
  height?: number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function getLayoutCenters(layout: VpsLayoutType, w: number, h: number): [number, number][] {
  const cx = w / 2;
  const cy = h / 2;
  switch (layout) {
    case 'horizontal':
      return [
        [w * 0.22, cy],
        [cx, cy],
        [w * 0.78, cy],
      ];
    case 'vertical':
      return [
        [cx, h * 0.22],
        [cx, cy],
        [cx, h * 0.78],
      ];
    case 'triangle_up':
      return [
        [cx, h * 0.25],
        [w * 0.27, h * 0.74],
        [w * 0.73, h * 0.74],
      ];
    case 'triangle_down':
      return [
        [w * 0.27, h * 0.26],
        [w * 0.73, h * 0.26],
        [cx, h * 0.75],
      ];
    case 'diagonal_up':
      return [
        [w * 0.24, h * 0.74],
        [cx, cy],
        [w * 0.76, h * 0.26],
      ];
    case 'diagonal_down':
      return [
        [w * 0.24, h * 0.26],
        [cx, cy],
        [w * 0.76, h * 0.74],
      ];
    case 'l_left':
      return [
        [w * 0.3, h * 0.26],
        [w * 0.3, h * 0.74],
        [w * 0.7, h * 0.74],
      ];
    case 'l_right':
      return [
        [w * 0.7, h * 0.26],
        [w * 0.3, h * 0.74],
        [w * 0.7, h * 0.74],
      ];
  }
}

function PatternDef({
  id,
  pattern,
  fillHex,
  strokeHex,
}: {
  id: string;
  pattern: VpsPatternType;
  fillHex: string;
  strokeHex: string;
}) {
  if (pattern === 'solid') return null;

  if (pattern === 'hatch') {
    return (
      <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="8" height="8" fill={fillHex} fillOpacity="0.26" />
        <line x1="0" y1="0" x2="0" y2="8" stroke={strokeHex} strokeWidth="2.4" />
      </pattern>
    );
  }

  if (pattern === 'crosshatch') {
    return (
      <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill={fillHex} fillOpacity="0.22" />
        <path d="M0,0 L8,8 M8,0 L0,8" stroke={strokeHex} strokeWidth="1.5" />
      </pattern>
    );
  }

  if (pattern === 'dot') {
    return (
      <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill={fillHex} fillOpacity="0.2" />
        <circle cx="4" cy="4" r="2.1" fill={strokeHex} />
      </pattern>
    );
  }

  // stripe
  return (
    <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse">
      <rect width="7" height="7" fill={fillHex} fillOpacity="0.2" />
      <rect x="0" y="0" width="3.2" height="7" fill={strokeHex} fillOpacity="0.88" />
    </pattern>
  );
}

function ShapePrimitive({
  spec,
  cx,
  cy,
  baseSize,
  patternId,
}: {
  spec: VpsStyledShape;
  cx: number;
  cy: number;
  baseSize: number;
  patternId: string;
}) {
  const colorMeta = VPS_COLOR_HEX[spec.color];
  const fillVal = spec.pattern === 'solid' ? colorMeta.fill : `url(#${patternId})`;
  const r = baseSize * 0.48;
  const transform = `translate(${cx}, ${cy}) rotate(${spec.rotationDeg}) scale(${spec.scale})`;

  if (spec.shape === 'square') {
    return (
      <g transform={transform}>
        <rect
          x={-r * 0.92}
          y={-r * 0.92}
          width={r * 1.84}
          height={r * 1.84}
          rx={2}
          fill={fillVal}
          stroke={colorMeta.stroke}
          strokeWidth={2.6}
        />
      </g>
    );
  }

  if (spec.shape === 'circle') {
    return (
      <g transform={transform}>
        <circle cx={0} cy={0} r={r * 0.94} fill={fillVal} stroke={colorMeta.stroke} strokeWidth={2.6} />
      </g>
    );
  }

  // Triangle
  const h = r * 1.86;
  const pts = `0,${-h * 0.56} ${r * 1.02},${h * 0.48} ${-r * 1.02},${h * 0.48}`;
  return (
    <g transform={transform}>
      <polygon
        points={pts}
        fill={fillVal}
        stroke={colorMeta.stroke}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
    </g>
  );
}

function ClutterBackground({
  level,
  seed,
  width,
  height,
}: {
  level: 0 | 1 | 2 | 3;
  seed: number;
  width: number;
  height: number;
}) {
  if (level === 0) return null;
  const rand = seededRand(seed);
  const lineCount = level === 1 ? 10 : level === 2 ? 20 : 32;
  const shapeCount = level === 1 ? 3 : level === 2 ? 6 : 10;
  const strokeColors = ['#cbd5e1', '#94a3b8', '#64748b'];

  const lines = Array.from({ length: lineCount }, (_, i) => {
    const x1 = rand() * width;
    const y1 = rand() * height;
    const x2 = rand() * width;
    const y2 = rand() * height;
    const stroke = strokeColors[i % strokeColors.length];
    return (
      <line
        key={`ln-${i}`}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={stroke}
        strokeOpacity={level === 1 ? 0.35 : level === 2 ? 0.48 : 0.62}
        strokeWidth={level === 3 ? 1.8 : 1.25}
      />
    );
  });

  const decoys = Array.from({ length: shapeCount }, (_, i) => {
    const cx = rand() * width;
    const cy = rand() * height;
    const s = 12 + rand() * 20;
    const type = i % 3;
    const rot = rand() * 180;
    if (type === 0) {
      return (
        <rect
          key={`dc-${i}`}
          x={-s / 2}
          y={-s / 2}
          width={s}
          height={s}
          transform={`translate(${cx},${cy}) rotate(${rot})`}
          fill="none"
          stroke="#94a3b8"
          strokeOpacity={level === 3 ? 0.55 : 0.38}
          strokeWidth={1.3}
        />
      );
    }
    if (type === 1) {
      return (
        <circle
          key={`dc-${i}`}
          cx={cx}
          cy={cy}
          r={s / 2}
          fill="none"
          stroke="#64748b"
          strokeOpacity={level === 3 ? 0.5 : 0.32}
          strokeWidth={1.3}
        />
      );
    }
    return (
      <polygon
        key={`dc-${i}`}
        points={`0,${-s * 0.55} ${s * 0.55},${s * 0.45} ${-s * 0.55},${s * 0.45}`}
        transform={`translate(${cx},${cy}) rotate(${rot})`}
        fill="none"
        stroke="#94a3b8"
        strokeOpacity={level === 3 ? 0.55 : 0.36}
        strokeWidth={1.3}
      />
    );
  });

  return (
    <g aria-hidden="true">
      {lines}
      {decoys}
    </g>
  );
}

export function VpsStimulusSvg({ card, width = 260, height = 112 }: VpsStimulusSvgProps) {
  const uid = useId().replace(/:/g, '');
  const isCompactLayout = card.layout !== 'horizontal';
  const viewW = isCompactLayout ? 240 : 280;
  const viewH = isCompactLayout ? 148 : 108;
  const baseSize = isCompactLayout ? 40 : 48;
  const centers = getLayoutCenters(card.layout, viewW, viewH);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${viewW} ${viewH}`}
      className="mx-auto block max-w-full select-none"
      role="img"
      aria-label={`Three-shape pattern: ${card.orderCode}`}
    >
      <defs>
        {card.shapes.map((s, idx) => (
          <PatternDef
            key={`pat-${idx}`}
            id={`${uid}-p-${idx}`}
            pattern={s.pattern}
            fillHex={VPS_COLOR_HEX[s.color].fill}
            strokeHex={VPS_COLOR_HEX[s.color].stroke}
          />
        ))}
      </defs>

      <rect
        x={1}
        y={1}
        width={viewW - 2}
        height={viewH - 2}
        rx={6}
        fill="#ffffff"
        stroke="#e2e8f0"
        strokeWidth={1}
      />

      <ClutterBackground
        level={card.clutterLevel}
        seed={card.clutterSeed}
        width={viewW}
        height={viewH}
      />

      {card.shapes.map((s, idx) => (
        <ShapePrimitive
          key={`${s.shape}-${idx}`}
          spec={s}
          cx={centers[idx][0]}
          cy={centers[idx][1]}
          baseSize={baseSize}
          patternId={`${uid}-p-${idx}`}
        />
      ))}
    </svg>
  );
}
