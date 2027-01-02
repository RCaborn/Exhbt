// What isn't the product: the ground round the picture, the captions, the student's report on a desk, and the end card.
// Colours and type are DESIGN.md's.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const LABEL = "Example. Only the name and degree are real.";
export const REPORT = "public/start/Power-forecast-report.pdf";

/**
 * The two cuts, in the film's own pixels. `view` is the browser window filmed, `hole` is where it goes, `words` is where the
 * captions go. On the tall one nothing that must be read is in the top 10% or the bottom 20%, where TikTok and Reels put theirs.
 */
export const CUTS = {
  wide: { out: [1600, 1000], view: [1280, 720], hole: [0, 100, 1600, 900], round: 0, touch: false },
  tall: { out: [1080, 1920], view: [390, 664], hole: [130, 388, 820, 1396], round: 44, touch: true },
};

const face = (family, weight, path) =>
  `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(join("node_modules", path)).toString("base64")}) format("woff2")}`;
const faces = () =>
  face("Bricolage", "200 800", "@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2") +
  [400, 500, 600].map((w) => face("Inter", w, `@fontsource/inter/files/inter-latin-${w}-normal.woff2`)).join("");

const html = (css, body) =>
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${faces()}*{box-sizing:border-box;margin:0}body{font-family:Inter;color:#0E0F12;overflow:hidden;-webkit-font-smoothing:antialiased}.b{font-family:Bricolage;font-weight:600;letter-spacing:-.03em;line-height:1.08;text-wrap:balance}${css}</style>${body}`;

/**
 * All that lies over the picture, as one page with no ground of its own: what is round the hole, every caption (`#c0`, `#c1`
 * and on) and the end card (`#end`). Each is shown by its opacity.
 */
export function over({ out: [w, h], hole: [x, y, hw, hh], round }, captions) {
  const tall = h > w;
  return html(
    `.hole,.edge{position:absolute;left:${x}px;top:${y}px;width:${hw}px;height:${hh}px;border-radius:${round}px}
     .hole{box-shadow:0 0 0 2000px ${tall ? "#E3FCF0" : "#fff"}}
     .edge{${tall ? "box-shadow:0 0 0 2px #0E0F12" : "border-top:2px solid #E5E6E8"}}
     .label{position:absolute;font-weight:500;color:#3E4044;${tall ? "left:0;right:0;top:332px;text-align:center;font-size:27px" : "right:40px;top:0;height:100px;display:flex;align-items:center;font-size:20px"}}
     .c{position:absolute;display:flex;align-items:center;${tall ? "left:90px;right:90px;top:198px;height:124px;justify-content:center;text-align:center;font-size:54px" : "left:40px;top:0;height:98px;width:1080px;font-size:38px"}}
     #end{position:absolute;inset:0;background:#4FE9B4;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;${tall ? "padding-bottom:180px" : ""}}
     h1{font-size:${tall ? 148 : 136}px;letter-spacing:-.045em;line-height:.98;margin:${tall ? 64 : 48}px 0 ${tall ? 48 : 36}px}
     .u{font-size:${tall ? 66 : 56}px}.s{font-weight:500;font-size:${tall ? 38 : 30}px;line-height:1.4;margin-top:${tall ? 48 : 36}px}`,
    `<div class="hole"></div><div class="edge"></div><p class="label">${LABEL}</p>
     ${captions.map((words, i) => `<p class="b c" id="c${i}">${words}</p>`).join("")}
     <div id="end"><svg width="${tall ? 168 : 132}" viewBox="0 0 220 220"><rect width="220" height="220" rx="55" fill="#0E0F12"/><path d="M50 100V65a15 15 0 0 1 15-15h35M170 120v35a15 15 0 0 1-15 15h-35" fill="none" stroke="#4FE9B4" stroke-width="20" stroke-linecap="round"/><circle cx="110" cy="110" r="16" fill="#4FE9B4"/></svg>
     <h1 class="b">Build your${tall ? "<br>" : " "}exhbt</h1><p class="b u">exhbt.co.uk</p><p class="s">Free to build.${tall ? "<br>" : " "}A paid plan puts it online.</p></div>`,
  );
}

/** The report lying on a desk: its first page and its results. `__at(t)` puts the sheets where they are, t from 0 to 1. */
export function desk(tall) {
  const sheet = (n) => `data:image/png;base64,${execFileSync("pdftoppm", ["-r", "170", "-f", n, "-l", n, "-png", REPORT], { maxBuffer: 1e8 }).toString("base64")}`;
  const name = REPORT.split("/").pop();
  return html(
    `body{background:#F6F7F8;height:100vh}
     .f{position:absolute;display:flex;align-items:center;gap:10px;font-weight:600;${tall ? "left:20px;top:22px;font-size:16px" : "left:100px;top:34px;font-size:20px"}}
     .f small{font-weight:500;font-size:${tall ? 13 : 15}px;color:#3E4044}
     img{position:absolute;display:block;background:#fff;border:1px solid #E5E6E8;border-radius:6px;box-shadow:0 18px 50px rgb(14 15 18/.14);${tall ? "width:350px;left:20px" : "width:530px"}}`,
    `<p class="f">${name} <small>4 pages</small></p><img id="a" src="${sheet("1")}"><img id="b" src="${sheet("3")}">
     <script>const ease=(t)=>{t=Math.min(1,Math.max(0,t));return 1-(1-t)**4};
     window.__at=(t)=>{${
       tall
         ? `a.style.top="64px";b.style.top=(700-ease((t-.38)*2.4)*388)+"px"`
         : `a.style.left="100px";a.style.top=(96-t*16)+"px";b.style.left="650px";b.style.top=(740-ease((t-.12)*2)*644-t*16)+"px"`
     }};__at(0)</script>`,
  );
}
