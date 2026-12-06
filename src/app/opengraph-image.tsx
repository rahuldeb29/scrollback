import { ImageResponse } from "next/og";

export const alt = "Scrollback 2026 — Your year. Unfiltered. An unofficial Instagram Wrapped.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function star(points: number, inner: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    pts.push(`${(r + rad * Math.cos(a)).toFixed(1)},${(r + rad * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
}

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#7800F5", position: "relative", overflow: "hidden", fontFamily: "sans-serif" }}>
        <svg width="520" height="520" viewBox="0 0 520 520" style={{ position: "absolute", right: -120, top: -140 }}>
          <path d={star(16, 0.68, 260)} fill="#E5FF32" />
        </svg>
        <svg width="300" height="300" viewBox="0 0 300 300" style={{ position: "absolute", left: -90, bottom: -110 }}>
          <path d={star(12, 0.55, 150)} fill="#FF56C7" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", padding: "70px 80px", color: "#fff" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 40, fontWeight: 800 }}>
            Scrollback
            <div style={{ display: "flex", background: "#E5FF32", color: "#141019", borderRadius: 999, padding: "4px 18px", fontSize: 30, border: "4px solid #141019" }}>2026</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 50, fontSize: 132, fontWeight: 900, lineHeight: 0.9, letterSpacing: -4, textTransform: "uppercase" }}>
            <span>Your year.</span>
            <span style={{ color: "#E5FF32" }}>Unfiltered.</span>
          </div>
          <div style={{ display: "flex", marginTop: 40, fontSize: 32, fontWeight: 600, color: "#FFF5DE" }}>An unofficial Instagram Wrapped · processed privately in your browser</div>
        </div>
      </div>
    ),
    size,
  );
}
