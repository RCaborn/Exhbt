// The address by itself, to lay over the room a film leaves for it at its end. White, with a line round it, so that it stands on any ground.
const F = require("../frame.cjs");
module.exports = [
  {
    id: "sticker", set: "sticker", name: "Your address on its own", shapes: ["wide"], clear: true,
    alt: "A white bar with the Exhbt logo and your address in it, and nothing round it.",
    html: () => `<div class="k" id="k" style="width:1000px;height:140px;position:relative;background:none"><div style="position:absolute;left:24px;top:24px;width:952px">${F.bar(F.LINK, 830)}</div></div>`,
    css: "html, body, .k { background: none !important; } .k .bar { box-shadow: 0 0 0 4px #0e0f12 !important; }",
  },
];
