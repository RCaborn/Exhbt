import type { NewThemeId } from "@/lib/portfolio-themes-new-types";

/*
 * A home page on paper in each new theme (decision 0047): after the opening project the rest go two to a row, a picture
 * takes no more than its share of a sheet, and no project is cut across two. A shadow that draws an edge is a border here,
 * since a PDF drops or clips the shadow. The name and the opening project share the first sheet, and the last line stays
 * with what is above it. Ledger keeps one project to a row, as an account does.
 */
export function homePaper(id: NewThemeId, T: string): string {
  const edge = (parts: string, colour: string) => `${T} ${parts}{border:1px solid var(${colour});box-shadow:none}`;
  const two = id === "ledger2" ? "" : `${T} .nh-rest>ul{grid-template-columns:repeat(2,minmax(0,1fr))}${T} .nh-rest>ul>li:last-child:nth-child(odd){grid-column:1/-1}`;
  const own: Partial<Record<NewThemeId, string>> = {
    exhbt2: edge(".nh-tile", "--pf-edge"),
    field: `${edge(".nh-tile", "--pf-edge")}${T} .nh-tile{padding:14px 16px;background:none}${T} .nh-rest>ul{gap:14px}`,
    plate: `${T} .nh-hero{padding-top:22px}`,
    ledger2: `${T} .nh-tile{padding-block:12px}`,
    logbook: `${T} .nh-tile>:is(.nh-words,.nh-fig){padding-block:10px}`,
    gallery: `${T} .nh-hero{--size:min(116px,var(--cap-p),calc(var(--w)*.985/var(--long-p)))}${T} .nh-tile>.nh-fig{border:1px solid var(--pf-ink);padding:12px 12px 8px;box-shadow:none}${T} .nh{--huge:84px}`,
  };
  return `
@media print{.nh-btn,.nh-top ul{display:none}.nh .nh-hero{padding-block:4px 14px}.nh-rest>ul>li,.nh-best,.nh-tile,.nh [data-section]{break-inside:avoid}.nh [data-section=work]{break-inside:auto}.nh-fig img{max-height:62mm}.nh-steps li{padding-bottom:7px;font-size:15px}
.nh-tiles[data-next]{display:block;margin-top:var(--gap)}.nh-tiles[data-next]::before{display:none}.nh .nh-tiles+[data-section]{padding-top:22px}.nh [data-section]:is([data-section=about],[data-section=experience],[data-section=quote],[data-section=contact]){padding-block:14px}.nh-end{break-before:avoid;padding-block:10px 0}
${two}${own[id] ?? ""}}`;
}
