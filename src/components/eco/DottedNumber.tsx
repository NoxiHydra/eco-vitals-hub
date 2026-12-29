import { cn } from "@/lib/utils";

const ROWS = 7;

/** 4×7 dot-matrix glyphs, matching the dotted numerals in the reference UI. */
const GLYPHS: Record<string, string[]> = {
  "0": ["1111", "1001", "1001", "1001", "1001", "1001", "1111"],
  "1": ["0110", "0010", "0010", "0010", "0010", "0010", "0111"],
  "2": ["1111", "0001", "0001", "1111", "1000", "1000", "1111"],
  "3": ["1111", "0001", "0001", "1111", "0001", "0001", "1111"],
  "4": ["1001", "1001", "1001", "1111", "0001", "0001", "0001"],
  "5": ["1111", "1000", "1000", "1111", "0001", "0001", "1111"],
  "6": ["1111", "1000", "1000", "1111", "1001", "1001", "1111"],
  "7": ["1111", "0001", "0001", "0010", "0010", "0100", "0100"],
  "8": ["1111", "1001", "1001", "1111", "1001", "1001", "1111"],
  "9": ["1111", "1001", "1001", "1111", "0001", "0001", "1111"],
  ".": ["00", "00", "00", "00", "00", "11", "11"],
  ",": ["00", "00", "00", "00", "00", "11", "10"],
  "-": ["000", "000", "000", "111", "000", "000", "000"],
  "—": ["000", "000", "000", "111", "000", "000", "000"],
  "%": ["1001", "0010", "0010", "0100", "0100", "1000", "1001"],
  " ": ["00", "00", "00", "00", "00", "00", "00"],
};

const GLYPH_GAP = 1;
const EMPTY_GLYPH = ["00", "00", "00", "00", "00", "00", "00"];

type Pt = { x: number; y: number };

function buildMatrix(value: string) {
  const chars = [...value].map((ch) => GLYPHS[ch] ?? EMPTY_GLYPH);
  const dots: Pt[] = [];
  let cursor = 0;

  chars.forEach((glyph, index) => {
    const width = glyph[0]?.length ?? 2;
    for (let row = 0; row < ROWS; row++) {
      const line = glyph[row] ?? "";
      for (let col = 0; col < width; col++) {
        if (line[col] === "1") {
          dots.push({ x: cursor + col + 0.5, y: row + 0.5 });
        }
      }
    }
    cursor += width + GLYPH_GAP;
    if (index === chars.length - 1) cursor -= GLYPH_GAP;
  });

  return { dots, cols: Math.max(1, cursor) };
}

/**
 * Dot-matrix numerals for hero readings. The SVG is decorative; the value is
 * exposed to assistive tech through the accessible label.
 */
export function DottedNumber({
  value,
  size = 36,
  trend,
  label,
  className,
}: {
  value: string;
  size?: number | undefined;
  trend?: "up" | "down" | undefined;
  label?: string | undefined;
  className?: string | undefined;
}) {
  const { dots, cols } = buildMatrix(value);
  const step = size / ROWS;
  const width = cols * step;
  const triangle = Math.max(6, Math.round(size * 0.2));

  return (
    <span
      role="img"
      aria-label={label ?? value}
      className={cn("inline-flex items-end gap-1.5 leading-none", className)}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        width={width}
        height={size}
        viewBox={`0 0 ${cols} ${ROWS}`}
        style={{ width, height: size }}
        className="block shrink-0 overflow-visible"
      >
        {dots.map((dot, i) => (
          <circle key={i} cx={dot.x} cy={dot.y} r={0.3} fill="currentColor" />
        ))}
      </svg>
      {trend ? (
        <svg
          aria-hidden="true"
          focusable="false"
          width={triangle}
          height={triangle}
          viewBox="0 0 10 10"
          className="shrink-0"
          style={{ marginBottom: Math.max(2, step * 0.35) }}
        >
          <path
            d={trend === "up" ? "M5 1.2 9.2 8.6H0.8Z" : "M5 8.8 0.8 1.4h8.4Z"}
            fill="currentColor"
          />
        </svg>
      ) : null}
    </span>
  );
}
