import { ImageResponse } from "next/og";
import { affiliateLink } from "@/lib/affiliates";
import { QR_BOX, qrPath } from "@/lib/qr";
import { loadFonts, Mark } from "./card";

/** What an affiliate posts (decision 0062): square, on the brand band, with "Ad" first and largest after the headline. And their QR code by itself. */
const SIDE = { width: 1080, height: 1080 };
const OURS_ALONE = { "Cache-Control": "private, no-store" };
const INK = "#0E0F12";
const MINT = "#4FE9B4";

const Code = ({ link, size }: { link: string; size: number }) => (
  <svg width={size} height={size} viewBox={`0 0 ${QR_BOX} ${QR_BOX}`}>
    <path d={qrPath(link)} fill={INK} />
  </svg>
);

export function affiliateCard(name: string) {
  const link = affiliateLink(name);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: INK, color: "white", padding: 80, fontFamily: "Inter" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", background: "white", color: INK, borderRadius: 14, padding: "10px 26px", fontSize: 52, fontWeight: 600 }}>Ad</div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Mark size={56} />
            <span style={{ fontFamily: "Bricolage", fontWeight: 600, fontSize: 52, letterSpacing: "-0.04em" }}>exhbt</span>
          </div>
        </div>
        <div style={{ display: "flex", fontFamily: "Bricolage", fontWeight: 600, fontSize: 128, lineHeight: 0.98, letterSpacing: "-0.04em" }}>Turn coursework into a page for employers</div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, fontSize: 32, color: "#C9CBCF" }}>
            <span>Your first project is free</span>
            <span style={{ color: MINT, fontWeight: 600, fontSize: name.length > 12 ? 34 : 42 }}>{link.replace("https://", "")}</span>
          </div>
          <div style={{ display: "flex", background: "white", borderRadius: 24 }}>
            <Code link={link} size={250} />
          </div>
        </div>
      </div>
    ),
    { ...SIDE, fonts: loadFonts(), headers: OURS_ALONE },
  );
}

export const qrCard = (name: string) =>
  new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "white" }}>
        <Code link={affiliateLink(name)} size={1080} />
      </div>
    ),
    { ...SIDE, headers: OURS_ALONE },
  );
