/**
 * Ambient backdrop ported from the original EcoVitals Hub site:
 * three drifting blurred blobs plus floating line doodles.
 */
export function HubBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        className="eco-blob"
        style={{
          width: 550,
          height: 550,
          background: "var(--blob-1)",
          top: -180,
          left: -120,
          animation: "blobMove1 13s ease-in-out infinite",
        }}
      />
      <div
        className="eco-blob"
        style={{
          width: 480,
          height: 480,
          background: "var(--blob-2)",
          bottom: -140,
          right: -100,
          animation: "blobMove2 16s ease-in-out infinite",
        }}
      />
      <div
        className="eco-blob"
        style={{
          width: 320,
          height: 320,
          background: "var(--blob-3)",
          top: "38%",
          left: "48%",
          animation: "blobMove3 11s ease-in-out infinite",
        }}
      />

      <div
        className="eco-doodle"
        style={{ top: "8%", left: "5%", animation: "doodleFloat 7s ease-in-out infinite" }}
      >
        <svg width="65" height="65" viewBox="0 0 65 65" fill="none">
          <circle
            cx="32.5"
            cy="32.5"
            r="27"
            stroke="#7c3aed"
            strokeWidth="2.5"
            strokeDasharray="7 5"
          />
          <circle cx="32.5" cy="32.5" r="13" stroke="#a78bfa" strokeWidth="2" />
        </svg>
      </div>
      <div
        className="eco-doodle"
        style={{ top: "14%", right: "7%", animation: "doodleFloat 9s ease-in-out 1s infinite" }}
      >
        <svg width="58" height="58" viewBox="0 0 58 58" fill="none">
          <rect
            x="7"
            y="7"
            width="44"
            height="44"
            rx="12"
            stroke="#7c3aed"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          <rect x="19" y="19" width="20" height="20" rx="6" stroke="#a78bfa" strokeWidth="1.5" />
        </svg>
      </div>
      <div
        className="eco-doodle"
        style={{ bottom: "22%", left: "6%", animation: "doodleFloat 6s ease-in-out 0.5s infinite" }}
      >
        <svg width="52" height="52" viewBox="0 0 52 52" fill="none">
          <polygon
            points="26,4 50,48 2,48"
            stroke="#7c3aed"
            strokeWidth="2.5"
            strokeDasharray="6 4"
            fill="none"
          />
        </svg>
      </div>
      <div
        className="eco-doodle"
        style={{ bottom: "14%", right: "5%", animation: "doodleSpin 15s linear infinite" }}
      >
        <svg width="60" height="60" viewBox="0 0 60 60" fill="none">
          <circle cx="30" cy="30" r="24" stroke="#a78bfa" strokeWidth="2" strokeDasharray="4 6" />
          <path d="M30 10v40M10 30h40" stroke="#7c3aed" strokeWidth="1.5" />
        </svg>
      </div>
      <div
        className="eco-doodle"
        style={{ top: "44%", left: "2%", animation: "doodleFloat 8s ease-in-out 2s infinite" }}
      >
        <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
          <path
            d="M23 40S5 28 5 16A9 9 0 0 1 23 12a9 9 0 0 1 18 4c0 12-18 24-18 24z"
            stroke="#7c3aed"
            strokeWidth="2.2"
            fill="none"
          />
        </svg>
      </div>
      <div
        className="eco-doodle"
        style={{ top: "28%", right: "3%", animation: "doodlePulse 4s ease-in-out infinite" }}
      >
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <path d="M2 22h8l4-10 6 18 5-12 4 6h9" stroke="#a78bfa" strokeWidth="2.4" fill="none" />
        </svg>
      </div>
    </div>
  );
}
