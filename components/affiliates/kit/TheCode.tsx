import { QR_BOX, qrPath } from "@/lib/qr";

/** Their code, once on a page: each picture that carries it shows this one. */
export function TheCode({ link }: { link: string }) {
  return (
    <svg aria-hidden width="0" height="0" className="aff-code">
      <symbol id="aff-code" viewBox={`0 0 ${QR_BOX} ${QR_BOX}`}>
        <path d={qrPath(link)} />
      </symbol>
    </svg>
  );
}
