import { aFew } from "@/lib/kit/pieces";
import { HUNG_AT, PictureLink } from "./Picture";

/** Four of them in a row, for a page that leads to the kit. Each opens there. */
export const Few = ({ address }: { address: string }) => (
  <div className="aff-few">
    {aFew(4).map((p) => <PictureLink key={p.id} piece={p} address={address} href={`/affiliates/kit#kit-${p.id}`} sizes={HUNG_AT} />)}
  </div>
);
