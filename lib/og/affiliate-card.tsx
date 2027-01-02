import { ImageResponse } from "next/og";
import { affiliateLink } from "@/lib/affiliates";
import { QR_BOX, qrPath } from "@/lib/qr";
import { loadFonts } from "./card";

/** An affiliate's QR code for something they print themselves (decision 0062), with "Ad" over it, for that has nothing else of ours. */
const SIDE = { width: 1080, height: 1080 };
const OURS_ALONE = { "Cache-Control": "private, no-store" };
const INK = "#0E0F12";

const Code = ({ link, size }: { link: string; size: number }) => (
  <svg width={size} height={size} viewBox={`0 0 ${QR_BOX} ${QR_BOX}`}>
    <path d={qrPath(link)} fill={INK} />
  </svg>
);

const Ad = () => <div style={{ display: "flex", background: INK, color: "white", borderRadius: 14, padding: "10px 26px", fontSize: 52, fontWeight: 600 }}>Ad</div>;

/** The address as it is drawn: whole, and as large as `room` has space for. */
const sizeFor = (letters: number, room: number, most: number) => Math.min(most, Math.floor(room / (letters * 0.57)));

export const qrCard = (name: string) =>
  new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "center", background: "white", color: INK, paddingTop: 48, fontFamily: "Inter" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: sizeFor(affiliateLink(name).length - 8, 860, 48), fontWeight: 600 }}>
          <Ad />
          <span>{affiliateLink(name).replace("https://", "")}</span>
        </div>
        <Code link={affiliateLink(name)} size={940} />
      </div>
    ),
    { ...SIDE, fonts: loadFonts(), headers: OURS_ALONE },
  );
