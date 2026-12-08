import { ImageResponse } from "next/og";

/** Imagen Open Graph de Taula Plena (1200×630) con los colores de la marca. */
export const OG_SIZE = { width: 1200, height: 630 };

export function renderOgImage({ headline, sub, tag }: { headline: string; sub: string; tag: string }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #02071e 0%, #1a1f38 55%, #2b2f6b 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", fontSize: 44, fontWeight: 700, letterSpacing: -1 }}>
          <span>taula</span>
          <span style={{ color: "#3cccbe" }}>plena</span>
          <span style={{ width: 12, height: 12, borderRadius: 6, background: "#3cccbe", marginLeft: 10 }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2, maxWidth: 980 }}>{headline}</div>
          <div style={{ fontSize: 32, marginTop: 28, color: "#c9cbe0", maxWidth: 960, lineHeight: 1.35 }}>{sub}</div>
        </div>
        <div style={{ display: "flex" }}>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              fontWeight: 700,
              color: "#02071e",
              background: "#3cccbe",
              borderRadius: 999,
              padding: "12px 28px",
            }}
          >
            {tag}
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
