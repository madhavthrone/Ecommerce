import type { RefObject } from "react";
import type { StoreCategory } from "@/lib/store-data";

const beadPalette = ["#9a7049", "#76543a", "#c5a475", "#e7dcc8", "#ad865b", "#d0b77f"];
const ringBeadCount = 108;
const ringRadius = 258;
const ringCenter = 300;

function stableCoordinate(value: number) {
  return Math.round(value * 1000) / 1000;
}

export function CountingRingScene({
  categories,
  activeStop = 0,
  beadCount = ringBeadCount,
  rotationRef,
}: {
  categories: StoreCategory[];
  activeStop?: number;
  beadCount?: number;
  rotationRef?: RefObject<SVGGElement | null>;
}) {
  return (
    <svg
      aria-hidden="true"
      className="counting-ring__svg"
      viewBox="0 0 600 600"
      role="presentation"
    >
      <defs>
        <radialGradient id="counting-bead-light" cx="30%" cy="24%">
          <stop offset="0" stopColor="#fff8eb" stopOpacity=".84" />
          <stop offset=".42" stopColor="#c4a477" />
          <stop offset="1" stopColor="#674a32" />
        </radialGradient>
        <filter id="counting-ring-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="3" />
          <feOffset dy="3" />
          <feComponentTransfer>
            <feFuncA type="linear" slope=".28" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle className="counting-ring__guide" cx={ringCenter} cy={ringCenter} r={ringRadius} />
      <g ref={rotationRef} className="counting-ring__rotor">
        {Array.from({ length: beadCount }, (_, index) => {
          const angle = (index / beadCount) * Math.PI * 2;
          const x = stableCoordinate(ringCenter + Math.cos(angle) * ringRadius);
          const y = stableCoordinate(ringCenter + Math.sin(angle) * ringRadius);
          return <circle className="counting-ring__bead" cx={x} cy={y} fill={beadPalette[index % beadPalette.length]} key={index} r={beadCount === 108 ? 6.4 : 9} filter="url(#counting-ring-shadow)" />;
        })}
        {categories.map((category, index) => {
          const angle = (-index * 360 * Math.PI) / (180 * categories.length);
          const shortName =
            category.name.length > 18
              ? `${category.name.slice(0, 16).trimEnd()}…`
              : category.name;
          return (
            <g
              className={`counting-ring__collection-mark${index === activeStop ? " is-active" : ""}`}
              key={category.slug}
              transform={`rotate(${(angle * 180) / Math.PI} ${ringCenter} ${ringCenter})`}
            >
              <circle cx={ringCenter + ringRadius} cy={ringCenter} r={15} />
              <text
                dominantBaseline="middle"
                style={{
                  fontSize: categories.length > 7 ? "6px" : "7px",
                }}
                textAnchor="end"
                transform={`rotate(${(-angle * 180) / Math.PI} ${ringCenter + ringRadius - 22} ${ringCenter})`}
                x={ringCenter + ringRadius - 22}
                y={ringCenter}
              >
                {String(index + 1).padStart(2, "0")} {shortName.toUpperCase()}
              </text>
            </g>
          );
        })}
        <circle className="counting-ring__guru" cx={ringCenter} cy={ringCenter + ringRadius + 10} r={16} />
        <path className="counting-ring__tassel" d="M300 576v20m0 0-13 16m13-16 13 16" />
      </g>
    </svg>
  );
}
