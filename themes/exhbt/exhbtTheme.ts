import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";

/**
 * The Exhbt theme for Astryx components (docs/brand.md, brand kit v1, 9 Nov 2026).
 * Mint leads, jade is mint's text-safe partner, ink is the text, the canvas is white.
 * The same values are the site's Tailwind tokens in app/globals.css: change both together.
 *
 * This is the design lab's proposed theme at its confident level (decision 0033; Rory's choice
 * defaulted to it on 28 Nov 2026): the type scale and display steps, the rings, the status
 * colours, the shadows, the radius tokens, motion, the frame of the app and a style for each
 * component. It wraps every route, visitors' pages included, so each setting a person's page
 * could feel was measured there before it was kept. The focus ring is jade everywhere but a
 * person's own page, where app/globals.css gives it the look's ink (the rule under .xp).
 * A plain h1 to h3 still takes the site's 48, 32 and 22px from app/globals.css; Astryx's Heading
 * takes this theme's 31, 25 and 20px.
 *
 * Build after any change:  npm run theme
 * (writes exhbt.css, exhbt.js and the .d.ts files beside this file; they are committed.)
 */
const MINT = "#4FE9B4";
const MINT_PRESS = "#36DDA4";
const JADE = "#00755D";
const INK = "#0E0F12";
const GRAPHITE = "#3E4044";
const SLATE = "#6F7278";
const LINE = "#E5E6E8";
const MIST = "#F6F7F8";

const WASH = "#E3FCF0";
const ERROR = "#C92324";
const WHITE = "#FFFFFF";
/** The site's field grey (--color-field in app/globals.css): a control's edge at rest, 3.5:1 on white. */
const FIELD = "#85888E";
/** Light grey for text on ink (--color-on-ink in app/globals.css). */
const ON_INK = "#C9CBCF";
/** Error's pale ground: the error red mixed into white (ink text on it is 16.6:1, the red 4.85:1). */
const ERROR_WASH = "#FBEBEB";

const both = (v: string): [string, string] => [v, v];

/** Text colours as tokens, for a component's own rule: Astryx flips them on an ink ground. */
const TEXT = "var(--color-text-primary)";
const TEXT_2 = "var(--color-text-secondary)";

/** One hue, so a Token or Badge asked for a colour the brand doesn't have comes out grey. */
const GREYED = ["blue", "cyan", "orange", "pink", "purple", "teal", "yellow", "gray"] as const;
const greyed = Object.fromEntries(
  GREYED.flatMap((c) => [
    [`--color-background-${c}`, both(MIST)],
    [`--color-border-${c}`, both(FIELD)],
    [`--color-icon-${c}`, both(GRAPHITE)],
    [`--color-text-${c}`, both(INK)],
  ]),
);

/**
 * The edge of a field or a choice: 1.5px, grey at rest (3.5:1), ink under the pointer, jade when
 * it has focus. The width is set through Astryx's --border-width on the control itself, so the
 * parts of an input group still join edge to edge.
 *
 * Focus. Astryx takes the outline off the native input inside a field, so the theme's ring never
 * drew there: what showed was a mint halo, too pale to be the focus indicator.
 * A field you type in draws the one ring every other control has (--focus-outline-*: 3px jade,
 * 2px clear) on its own box while anything inside it has focus, and the halo goes. The base
 * layer's ink halo on the input itself is taken off in app/globals.css ("One focus ring on an
 * Astryx field"). Seen in the browser on a text field and a text area. No real page draws
 * Astryx's number field, Selector or input group yet: the number field is given the same ring
 * unseen, a Selector keeps the jade edge only, and a field inside an input group would draw the
 * ring on its inner box, so whoever first uses one looks at its focus before shipping it.
 */
const EDGE = "1.5px";
const RING = {
  outline: "var(--focus-outline-width) solid var(--focus-outline-color)",
  outlineOffset: "var(--focus-outline-offset)",
};
const field = {
  "--border-width": EDGE,
  borderColor: FIELD,
  backgroundColor: WHITE,
  ":hover": { borderColor: INK, boxShadow: "none" },
};
const fieldStatus = (colour: string) => ({ borderColor: colour, ":hover": { borderColor: colour }, ":focus-within": { borderColor: colour } });
const fieldStates = (focus: Record<string, string>) => ({
  base: { ...field, ":focus-within": { borderColor: JADE, boxShadow: "none", ...focus } },
  "status:error": fieldStatus(ERROR),
  "status:success": fieldStatus(JADE),
  "status:warning": fieldStatus(INK),
  disabled: { borderColor: FIELD, ":hover": { borderColor: FIELD } },
});
const typedField = fieldStates(RING);

/**
 * What the type scale can't say: display steps are semibold and set tight, headings a little
 * tighter than Astryx's 4px grid gives, the lead paragraph is regular weight and a label is
 * semibold. A scale given again for phones (adaptations, below) regenerates these tokens, and so
 * does neutral's own rule for touch screens, so each rule repeats them.
 */
const VOICE = {
  "--text-display-1-weight": "var(--font-weight-semibold)",
  "--text-display-2-weight": "var(--font-weight-semibold)",
  "--text-display-3-weight": "var(--font-weight-semibold)",
  "--text-display-1-leading": "1",
  "--text-display-2-leading": "1.04",
  "--text-display-3-leading": "1.08",
  "--text-heading-1-leading": "1.12",
  "--text-heading-2-leading": "1.16",
  "--text-heading-3-leading": "1.25",
  "--text-large-weight": "var(--font-weight-normal)",
  "--text-large-leading": "1.5",
  "--text-label-weight": "var(--font-weight-semibold)",
};

/**
 * The light satin finish (decision 0034; Rory, 28 Nov 2026: "B with C's shadows"). Light is added, never
 * hue: every colour here is white or ink at a low alpha, but the hero ground, which mixes a little mint
 * into white. No gloss or glow, and no glass or blur in what lies in the page (what floats is glass: GLASS,
 * below). The values are the finish proof's (finish B; C for the two
 * shadows of what lies in the page). They are the theme's own tokens (localTokens, below) because Astryx's
 * shadow scale is for what floats: low, medium and high keep that meaning.
 *
 * A person's own page takes none of it. app/globals.css sets every token here to its matte value under
 * .xp, the portfolio's home and a job link's page ("The satin finish stops at a person's own page"), so
 * the button, card and bar rules below resolve there to exactly what they were. That is why a button's
 * whole shadow is one token: `none` cannot sit in a list of shadows.
 */
const SATIN_EDGE = "inset 0 1px 0 rgb(255 255 255 / 0.45)";
const SATIN_BUTTON = "0 1px 2px rgb(14 15 18 / 0.10)";
const SATIN_BUTTON_HOVER = "0 1px 2px rgb(14 15 18 / 0.12), 0 3px 8px -3px rgb(14 15 18 / 0.14)";
/** Astryx's own list for a button, which a person's page keeps; the finish adds the shadow to it. */
const BUTTON_MOVES = "background-image, background-color, color, opacity, transform";
const SATIN = {
  // Top light on the mint button: an image over the button's own colour.
  "--exhbt-finish-light": "linear-gradient(180deg, rgb(255 255 255 / 0.22) 0%, rgb(255 255 255 / 0) 62%)",
  // The mint button: a 1px highlight on its top edge and a soft shadow; a little more under the pointer.
  "--exhbt-shadow-primary": `${SATIN_EDGE}, ${SATIN_BUTTON}`,
  "--exhbt-shadow-primary-hover": `${SATIN_EDGE}, ${SATIN_BUTTON_HOVER}`,
  // Under the white and the ink button: the soft shadow alone.
  "--exhbt-shadow-button": SATIN_BUTTON,
  "--exhbt-button-moves": `${BUTTON_MOVES}, box-shadow`,
  // A card that lies in the page: white falling a whisper towards its foot, and a soft shadow (C's).
  "--exhbt-finish-surface": "linear-gradient(180deg, rgb(14 15 18 / 0) 45%, rgb(14 15 18 / 0.012) 100%)",
  "--exhbt-shadow-rest": "0 1px 2px rgb(14 15 18 / 0.05), 0 10px 24px -10px rgb(14 15 18 / 0.13)",
  // The same card under the pointer, where the whole card is one thing to press (choosing how to add an exhbt): it
  // lifts 2px and its shadow falls a little longer and deeper. Pressed, it goes down onto the button's shadow.
  "--exhbt-shadow-lift": "0 1px 2px rgb(14 15 18 / 0.05), 0 16px 32px -12px rgb(14 15 18 / 0.16)",
  // Under the top bar, whose hairline stays (C's).
  "--exhbt-shadow-bar": "0 8px 22px -12px rgb(14 15 18 / 0.17)",
  // A hero's ground: a little mint in white at the top, plain white by the button. Slate small print on
  // its deepest point (#F6FEFB) is 4.71:1, graphite 10.1:1, ink 18.7:1.
  "--exhbt-finish-ground": `linear-gradient(180deg, color-mix(in srgb, ${MINT} 5%, ${WHITE}) 0%, ${WHITE} 72%)`,
};
/**
 * The work shadow (decision 0035): the work in its frame on a marketing page, and nothing else. Deeper and longer
 * than the pack shadow, so the page in the frame stands on the page: a hairline under its edge, a close shadow, a
 * wide soft one and a long one that falls below it, all ink at a low alpha. The app's screens that show the same
 * frame keep the pack shadow. components/home/BrowserFrame.tsx is the one file that reads it
 * (scripts/check-raised.mjs).
 */
const WORK_SHADOW =
  "0 1px 0 rgb(14 15 18 / 0.07), 0 3px 8px -2px rgb(14 15 18 / 0.08), 0 10px 30px rgb(14 15 18 / 0.07), 0 28px 48px -20px rgb(14 15 18 / 0.24)";
/**
 * Glass (decision 0043): what content passes under. These are its measures; the recipe that uses them is the
 * GLASS block of app/globals.css, the one place that writes backdrop-filter. The blur itself is written out there,
 * because some versions of Safari are reported to ignore a variable in it.
 *
 * Each strength is how much of the ground shows, and each is the least that keeps its words at 4.5:1 over the worst
 * thing that can pass under it, with the pressed tint on top. scripts/check-tokens.mjs works that out and
 * scripts/check-glass.mjs holds the floor, so a strength can go up and never down.
 */
const GLASS = {
  // White glass: ink on clear, ink and graphite on a bar, anything but slate on a panel.
  "--exhbt-glass-clear": "56%",
  "--exhbt-glass-bar": "74%",
  "--exhbt-glass-panel": "92%",
  // Any white glass over a dark look, which would turn it mid grey.
  "--exhbt-glass-over-dark": "96%",
  // Ink glass, with white words.
  "--exhbt-glass-ink": "90%",
  // Mint: inside a piece of glass, and alone on a picture.
  "--exhbt-glass-mint": "55%",
  "--exhbt-glass-mint-alone": "68%",
  // The same on a look's own card colour. Higher, because Night's quiet text is a light grey on a dark card.
  "--exhbt-glass-look-clear": "68%",
  "--exhbt-glass-look-bar": "84%",
  "--exhbt-glass-look-panel": "92%",
  // The white rim and the light along its top; the hairline round it; the shadow under it.
  "--exhbt-glass-rim": "inset 0 0 0 1.5px rgb(255 255 255 / 0.75), inset 0 2px 3px rgb(255 255 255 / 0.9)",
  "--exhbt-glass-rim-dark": "inset 0 0 0 1px rgb(255 255 255 / 0.14), inset 0 1px 1px rgb(255 255 255 / 0.16)",
  "--exhbt-glass-edge": "0 0 0 1px rgb(14 15 18 / 0.1)",
  "--exhbt-glass-drop": "0 14px 30px -10px rgb(14 15 18 / 0.35)",
};
/**
 * Buttons that answer (decision 0043). A press gives to 97% in 90ms and springs back past its size once, about 1%,
 * in the medium tempo. Under a finger it gives the same and comes back without passing its size: Astryx draws a press
 * by touch itself, with times of its own. The lists of times and curves follow --exhbt-button-moves in order: five colours and the
 * like, then the transform, then the shadow (a person's page has no shadow in its list and the last pair is unused).
 */
const ANSWER = {
  "--exhbt-press-scale": "0.97",
  "--exhbt-press-spring": "cubic-bezier(0.3, 2.2, 0.5, 1)",
  "--exhbt-button-times":
    "var(--duration-fast), var(--duration-fast), var(--duration-fast), var(--duration-fast), var(--duration-medium), var(--duration-fast)",
  "--exhbt-button-times-down": "var(--duration-fast), var(--duration-fast), var(--duration-fast), var(--duration-fast), 90ms, var(--duration-fast)",
  "--exhbt-button-curves":
    "var(--ease-standard), var(--ease-standard), var(--ease-standard), var(--ease-standard), var(--exhbt-press-spring), var(--ease-standard)",
  // The light under the pointer, in the button's own colour made lighter (globals.css, "Buttons that answer").
  "--exhbt-light-mint": `color-mix(in srgb, ${MINT} 55%, ${WHITE})`,
  "--exhbt-light-white": WHITE,
  "--exhbt-light-ink": `color-mix(in srgb, ${INK} 70%, ${WHITE})`,
};
/** A button nobody can press takes no light and no shadow (Astryx takes its own overlays off it too). */
const OFF = ':is(:disabled,[aria-disabled="true"])';
/** Astryx's overlays, said again where the top light takes the button's background image. */
const HOVER_TINT = "linear-gradient(var(--color-overlay-hover), var(--color-overlay-hover))";
const PRESSED_TINT = "linear-gradient(var(--color-overlay-pressed), var(--color-overlay-pressed))";

/**
 * A press by touch. Astryx does not draw one from :active under a coarse pointer (it paints on the
 * touch and outlives a scroll); it paints its own fading overlay while it marks the button
 * data-astryx-press. These say the same for the finish: the overlay alone and no shadow while pressed,
 * the light back under it as it fades. They are given again after the coarse pointer's :active
 * (adaptations, below), because a later rule of the same weight wins.
 */
const PRESS_ON = ':is([data-astryx-press="on"])';
const PRESS_FADING = ':is([data-astryx-press="fading"])';
/**
 * The press itself. By mouse, pen or the space bar it is :active; by Enter, which has no :active, the site's one
 * script marks the button data-pressed for the 90ms it takes to go down (components/site/ButtonLight.tsx); by touch
 * it is Astryx's own mark, so a finger that is only scrolling presses nothing. A button inside a group stays still,
 * as Astryx has it, because its edges are joined to its neighbours'.
 */
const CAN_PRESS = ':not(:disabled,[aria-disabled="true"],.astryx-button-group *)';
const PRESS_BY_MOUSE = `:active${CAN_PRESS}`;
const PRESS_BY_KEY = `:is([data-pressed])${CAN_PRESS}`;
const PRESS_BY_TOUCH = `${PRESS_ON}${CAN_PRESS}`;
const GIVES = {
  transform: "scale(var(--exhbt-press-scale))",
  transitionDuration: "var(--exhbt-button-times-down)",
  // Down is plain: only the way back passes its mark.
  transitionTimingFunction: "var(--ease-standard)",
};
const STILL = { transform: "none" };
const PRIMARY_TOUCH = {
  [PRESS_FADING]: { backgroundImage: "var(--exhbt-finish-light), var(--_press-paint-image)", boxShadow: "var(--exhbt-shadow-primary)" },
  [PRESS_ON]: { backgroundImage: "var(--_press-paint-image)", boxShadow: "none" },
  [OFF]: { backgroundImage: "none", boxShadow: "none" },
};
const AT_REST = { backgroundColor: MINT, backgroundImage: "var(--exhbt-finish-light)", boxShadow: "var(--exhbt-shadow-primary)" };
const QUIET_TOUCH = { [PRESS_ON]: { boxShadow: "none" }, [OFF]: { boxShadow: "none" } };

/**
 * A surface that floats over the page (a menu, a popover): white, a hairline and the low shadow. This is what a
 * browser without glass draws; where there is glass, the GLASS block of app/globals.css takes these over.
 */
const floating = {
  backgroundColor: WHITE,
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: LINE,
};

export const exhbtTheme = defineTheme({
  name: "exhbt",
  extends: neutralTheme,
  // Type with a voice (decision 0033, the confident level). Ratio 1.25 from 16px: text 16, large 20,
  // Astryx's headings 31, 25 and 20, display 61, 49 and 39. The display steps are semibold and set
  // tight (VOICE); the larger hero step, `type="hero"`, sizes the opening line on wide screens. The scale
  // also sizes the bare text Astryx's reset gives every page, visitors' included: every box on a person's
  // page was measured before and after, with a mouse and by touch, and none moved (brief 1a, step 9).
  typography: {
    scale: { base: 16, ratio: 1.25 },
    body: { family: "Inter", fallbacks: "system-ui, sans-serif" },
    heading: { family: "Bricolage Grotesque Variable", fallbacks: "Inter, system-ui, sans-serif", weight: "semibold" },
    code: { family: "Inter", fallbacks: "system-ui, sans-serif" },
  },
  radius: { base: 8, multiplier: 1 },

  // Motion: three tempos and one character. Fast is feedback (hover, press, a field's edge), medium is
  // something arriving (a sheet, a menu, a toast), slow is a moment that is watched (ticks filling, a
  // stroke being drawn). Expressive: entrances and moves overshoot a little; exits and fades never do.
  motion: { fast: 140, medium: 320, slow: 720, ratio: 0.75, character: "expressive" },

  // The theme's own tokens, beside Astryx's.
  localTokens: {
    // The hero size, fluid: 48px on a phone, 86px at 1024 wide, 96px from about 1143. The site's pages read it
    // only from 64rem, for their opening line (globals.css, .display-hero); the lab's type="hero" at every width.
    "--exhbt-hero-size": "clamp(3rem, 8.4vw, 6rem)",
    // The one content line: every page's content is this wide at most, with this gutter, and the
    // top bar pads itself to the same edge (top-nav, below). 72rem is the site's width today.
    "--exhbt-content-width": "72rem",
    "--exhbt-gutter": "clamp(1rem, 4vw, 2rem)",
    // The light satin finish (decision 0034). SATIN, above, says what each is.
    ...SATIN,
    // Glass, and buttons that answer (decision 0043; GLASS and ANSWER, above).
    ...GLASS,
    ...ANSWER,
    // The work in its frame on a marketing page (decision 0035; WORK_SHADOW, above).
    "--exhbt-shadow-work": WORK_SHADOW,
  },

  // The site is light only, so both halves of each pair are the light value.
  tokens: {
    "--color-accent": [MINT, MINT],
    "--color-on-accent": [INK, INK],
    "--color-accent-muted": [WASH, WASH],
    "--color-text-accent": [JADE, JADE],
    "--color-icon-accent": [JADE, JADE],
    "--color-text-primary": [INK, INK],
    "--color-text-secondary": [GRAPHITE, GRAPHITE],
    "--color-text-disabled": [SLATE, SLATE],
    "--color-icon-primary": [INK, INK],
    "--color-icon-secondary": [GRAPHITE, GRAPHITE],
    "--color-background-body": [WHITE, WHITE],
    "--color-background-surface": [WHITE, WHITE],
    "--color-background-card": [WHITE, WHITE],
    "--color-background-muted": [MIST, MIST],
    "--color-border": [LINE, LINE],
    "--color-error": [ERROR, ERROR],
    "--color-text-error": [ERROR, ERROR],
    "--color-border-error": [ERROR, ERROR],
    // Touch-friendly control heights: 44px is the default button and field.
    "--size-element-sm": "36px",
    "--size-element-md": "44px",
    "--size-element-lg": "48px",

    // Display type: semibold, set tight. Headings a little tighter than Astryx's 4px grid gives.
    ...VOICE,

    // Radius, one owner: 8 inside a control, 14 for a control or small panel, 20 for a card or
    // sheet, 28 for a page-sized panel. Buttons, tokens and the segmented control are pills.
    "--radius-inner": "8px",
    "--radius-element": "14px",
    "--radius-container": "20px",
    "--radius-page": "28px",
    "--radius-chat": "28px",

    // Shadows. In the flow of a page the work (a person's page in its frame) takes the pack shadow
    // (shadow-pack, app/globals.css), and on a marketing page the work shadow (WORK_SHADOW, above;
    // decision 0035); a button, a card and the top bar take the satin finish's soft shadows, which
    // are the theme's own tokens (SATIN, above; decision 0034). Low and medium are for what floats
    // over the page for a moment: menus and popovers (low), toasts (medium). Dialogs and sheets take high.
    // A menu, a popover or a toast that is drawn as glass takes the glass's own shadow instead (GLASS, above).
    "--shadow-low": "0 1px 2px rgb(14 15 18 / 0.06), 0 6px 16px rgb(14 15 18 / 0.08)",
    "--shadow-med": "0 1px 2px rgb(14 15 18 / 0.06), 0 10px 28px rgb(14 15 18 / 0.12)",
    "--shadow-high": "0 1px 2px rgb(14 15 18 / 0.06), 0 20px 48px -12px rgb(14 15 18 / 0.2)",
    // The rings Astryx documents for inputs, in the brand (its own defaults are blue).
    "--shadow-inset-hover": `inset 0 0 0 2px color-mix(in srgb, ${INK} 16%, transparent)`,
    "--shadow-inset-selected": `inset 0 0 0 2px ${INK}`,
    "--shadow-inset-success": `inset 0 0 0 2px color-mix(in srgb, ${JADE} 35%, transparent)`,
    "--shadow-inset-warning": `inset 0 0 0 2px color-mix(in srgb, ${INK} 35%, transparent)`,
    "--shadow-inset-error": `inset 0 0 0 2px color-mix(in srgb, ${ERROR} 35%, transparent)`,

    // Focus: one jade ring on every control, 3px wide and 2px clear (5.67:1 on white, 5.25:1 on the
    // wash, 5.29:1 on mist, 3.38:1 on ink, 3.69:1 on mint). Astryx's own is 2px of the accent: mint,
    // 1.5:1 on white. Under Astryx's own dark surfaces (a toast, a tooltip) onDark, below, makes it
    // mint. On a person's page the ring takes the look's ink instead (.xp in app/globals.css).
    "--focus-outline-width": "3px",
    "--focus-outline-color": JADE,
    "--focus-outline-offset": "2px",

    // Status, in the brand. Go, live and checked are mint and jade; information is ink on mist;
    // a warning is ink too, told apart by its icon and its edge (the brand has no amber); an error
    // is the one red.
    "--color-info": both(INK),
    "--color-on-info": both(WHITE),
    "--color-info-muted": both(MIST),
    "--color-on-info-muted": both(INK),
    "--color-text-info": both(INK),
    "--color-icon-info": both(INK),
    "--color-border-info": both(INK),
    "--color-success": both(MINT),
    "--color-on-success": both(INK),
    "--color-success-muted": both(WASH),
    "--color-on-success-muted": both(INK),
    "--color-text-success": both(JADE),
    "--color-icon-success": both(JADE),
    "--color-border-success": both(JADE),
    "--color-warning": both(INK),
    "--color-on-warning": both(WHITE),
    "--color-warning-muted": both(WHITE),
    "--color-on-warning-muted": both(INK),
    "--color-text-warning": both(INK),
    "--color-icon-warning": both(INK),
    "--color-border-warning": both(INK),
    "--color-error-muted": both(ERROR_WASH),
    "--color-on-error": both(WHITE),
    "--color-background-error-inverted": both(ERROR),
    "--color-on-error-muted": both(ERROR),
    "--color-icon-error": both(ERROR),
    // The categorical colours: green is the brand's own pair, red is the error pair, the rest are grey.
    ...greyed,
    "--color-background-green": both(WASH),
    "--color-border-green": both(JADE),
    "--color-icon-green": both(JADE),
    "--color-text-green": both(JADE),
    "--color-background-red": both(ERROR_WASH),
    "--color-border-red": both(ERROR),
    "--color-icon-red": both(ERROR),
    "--color-text-red": both(ERROR),

    // Grounds and lines the neutral theme leaves tinted. The stronger edge (a field's, a switch's
    // track) is the site's field grey, 3.5:1 on white.
    "--color-border-emphasized": both(FIELD),
    "--color-background-popover": both(WHITE),
    "--color-background-inverted": both(INK),
    "--color-neutral": both(MIST),
    "--color-overlay": both("rgb(14 15 18 / 0.5)"),
    "--color-overlay-hover": both("rgb(14 15 18 / 0.05)"),
    "--color-overlay-pressed": both("rgb(14 15 18 / 0.1)"),
    "--color-skeleton": both("#ECEDEF"),
    "--color-track": both(LINE),
    "--color-shadow": both("rgb(14 15 18 / 0.08)"),
    "--color-tint-hover": both(INK),
    "--color-icon-disabled": both(SLATE),
    "--color-on-dark": WHITE,
    "--color-on-light": INK,
  },

  adaptations: {
    rules: [
      // Touch: :active is not a press there (PRIMARY_TOUCH, above), and :hover is what a tap leaves
      // behind, so a button under a finger that is scrolling, or one just tapped, keeps its resting finish.
      {
        when: { pointer: "coarse" },
        value: {
          components: {
            button: {
              base: { [PRESS_BY_MOUSE]: STILL, [PRESS_BY_TOUCH]: GIVES },
              "variant:primary": { ":hover": AT_REST, ":active": AT_REST, ...PRIMARY_TOUCH },
              "variant:secondary": { ":active": { boxShadow: "var(--exhbt-shadow-button)" }, ...QUIET_TOUCH },
              "variant:ink": { ":active": { boxShadow: "var(--exhbt-shadow-button)" }, ...QUIET_TOUCH },
            },
          },
        },
      },
      // Reduced motion: a press changes the colour and nothing moves.
      { when: { motion: "reduce" }, value: { components: { button: { base: { [PRESS_BY_MOUSE]: STILL, [PRESS_BY_KEY]: STILL, [PRESS_BY_TOUCH]: STILL } } } } },
      // The neutral base theme re-derives the scale for a touch screen below 1024px (ratio 1.17),
      // which would flatten the display steps. These come after it and set the scale on purpose:
      // a tablet keeps the desktop scale, and anything narrower than 640px, at any pointer, steps
      // display down to 48, 40 and 33px and the headings to 28, 23 and 19px, with text still 16px.
      { when: { width: { below: "lg" }, pointer: "coarse" }, value: { typography: { scale: { base: 16, ratio: 1.25 } }, tokens: VOICE } },
      { when: { width: { below: "sm" } }, value: { typography: { scale: { base: 16, ratio: 1.2 } }, tokens: VOICE } },
    ],
  },

  components: {
    button: {
      // One pill shape for every button; ink text on mint (12.4:1), never white on mint.
      // It gives when it is pressed and springs back (ANSWER, above); the light and the icons are in globals.css.
      base: {
        borderRadius: "9999px",
        fontWeight: "600",
        transitionProperty: "var(--exhbt-button-moves)",
        transitionDuration: "var(--exhbt-button-times)",
        transitionTimingFunction: "var(--exhbt-button-curves)",
        [PRESS_BY_MOUSE]: GIVES,
        [PRESS_BY_KEY]: GIVES,
        [PRESS_BY_TOUCH]: GIVES,
      },
      // The mint button, satin (decision 0034): a top light over its own colour, a 1px highlight on its
      // top edge and a soft shadow. Astryx draws hover and pressed as a background image of its own, and
      // the top light is one too, so each state is said here with Astryx's overlay token in it: under the
      // pointer the light stays over the overlay and the button deepens a step; pressed is the overlay
      // alone with no shadow, so it reads as pushed in without a bevel. A touch press is Astryx's own
      // fading paint (data-astryx-press), which the last two rules hand back to it. The focus ring is the
      // outline, so a shadow never hides it. Ink on the lightest point of the light (#76EEC4) is 13.5:1, and 9.0:1 on the pressed button.
      "variant:primary": {
        backgroundColor: MINT,
        color: INK,
        backgroundImage: "var(--exhbt-finish-light)",
        boxShadow: "var(--exhbt-shadow-primary)",
        ":hover": {
          backgroundColor: MINT_PRESS,
          backgroundImage: `var(--exhbt-finish-light), ${HOVER_TINT}`,
          boxShadow: "var(--exhbt-shadow-primary-hover)",
        },
        ":active": { backgroundImage: PRESSED_TINT, boxShadow: "none" },
        ...PRIMARY_TOUCH,
      },
      // The white button with an ink edge: the soft shadow only, so it stays the quieter of the two.
      "variant:secondary": {
        backgroundColor: WHITE,
        color: INK,
        borderColor: INK,
        borderWidth: "1.5px",
        borderStyle: "solid",
        boxShadow: "var(--exhbt-shadow-button)",
        ":active": { boxShadow: "none" },
        ...QUIET_TOUCH,
      },
      // For mint and wash bands, where a mint button would disappear. No top light: on ink it shows as a
      // grey band.
      "variant:ink": {
        backgroundColor: INK,
        color: WHITE,
        boxShadow: "var(--exhbt-shadow-button)",
        ":active": { boxShadow: "none" },
        ...QUIET_TOUCH,
      },
      // Destructive: the error red on its pale ground (4.85:1), not Astryx's salmon. It stays matte, and
      // so does a ghost button: neither should ask to be pressed.
      "variant:destructive": { backgroundColor: ERROR_WASH, color: ERROR },
    },

    // ── Type ────────────────────────────────────────────────────────────────
    heading: {
      base: { letterSpacing: "-0.02em", textWrap: "balance" },
      // The display face's tracking, as the site's h1 to h3 have it.
      "level:1": { letterSpacing: "-0.03em" },
      "level:2": { letterSpacing: "-0.03em" },
      "level:3": { letterSpacing: "-0.02em" },
      "type:display-1": { letterSpacing: "-0.04em" },
      "type:display-2": { letterSpacing: "-0.035em" },
      "type:display-3": { letterSpacing: "-0.03em" },
      // The hero step: the one line a visitor reads first. Only the lab sets this type; the site's opening line
      // takes the same size, leading and tracking from 64rem in globals.css (.display-hero), so change both together.
      "type:hero": {
        fontSize: "var(--exhbt-hero-size)",
        fontWeight: "var(--font-weight-semibold)",
        lineHeight: "0.98",
        letterSpacing: "-0.045em",
      },
    },
    text: {
      base: { textWrap: "pretty" },
      "type:display-1": { fontFamily: "var(--font-family-heading)", letterSpacing: "-0.04em" },
      "type:display-2": { fontFamily: "var(--font-family-heading)", letterSpacing: "-0.035em" },
      "type:display-3": { fontFamily: "var(--font-family-heading)", letterSpacing: "-0.03em" },
    },

    // ── Surfaces: a hairline, one radius, and the satin finish on a card that lies in the page ──
    // A card at Astryx's elevation "none" (every card in the flow of a page) takes the finish's ground
    // and its soft shadow (decision 0034); one that floats keeps Astryx's own elevation. A muted card is
    // a tinted area, not a thing, so it stays flat. A choice (selectable-card) is a form control and lies flat.
    card: {
      base: { borderRadius: "var(--radius-container)", padding: "var(--spacing-6)", borderColor: LINE },
      "elevation:none": { backgroundImage: "var(--exhbt-finish-surface)", boxShadow: "var(--exhbt-shadow-rest)" },
      "variant:muted": { backgroundColor: MIST, borderColor: "transparent", backgroundImage: "none", boxShadow: "none" },
    },
    section: { base: { padding: "var(--spacing-6)" } },
    "selectable-card": {
      base: { borderRadius: "var(--radius-container)", borderWidth: EDGE, borderColor: LINE, ":hover": { borderColor: INK } },
      // Chosen: an ink edge and ring (Astryx's own is the accent, which is mint here and 1.5:1 on white).
      // Mint is kept for the tick inside it. `selected` is a prop with a value on this component, not a state.
      "selected:true": { borderColor: INK, boxShadow: `inset 0 0 0 1.5px ${INK}` },
    },
    "clickable-card": {
      base: {
        borderRadius: "var(--radius-container)",
        borderColor: LINE,
        backgroundImage: "var(--exhbt-finish-surface)",
        boxShadow: "var(--exhbt-shadow-rest)",
        ":hover": { borderColor: INK },
      },
      "variant:muted": { backgroundImage: "none", boxShadow: "none" },
    },

    // ── Fields: they lie flat ────────────────────────────────────────────────
    "field-label": { base: { fontWeight: "var(--font-weight-semibold)" } },
    "text-input": typedField,
    "text-area": typedField,
    selector: fieldStates({}),
    "number-input": typedField,
    // A field with a fixed part beside it (name + .exhbt.co.uk): one box, the fixed part on mist.
    "input-group": { base: { "--border-width": EDGE } },
    "input-group-text": { base: { backgroundColor: MIST, color: GRAPHITE, borderColor: FIELD } },
    "checkbox-indicator": {
      base: { borderWidth: EDGE, borderColor: FIELD, borderRadius: "6px" },
      checked: { backgroundColor: MINT, borderColor: INK, color: INK },
    },
    "radio-indicator": {
      base: { borderWidth: EDGE, borderColor: FIELD },
      checked: { backgroundColor: MINT, borderColor: INK, color: INK },
    },
    // Off is grey; on is mint with an ink edge and an ink thumb (a white thumb is lost on mint).
    switch: {
      base: { "--color-background-gray": FIELD },
      checked: { backgroundColor: MINT, boxShadow: `inset 0 0 0 ${EDGE} ${INK}` },
    },
    "switch-thumb": { checked: { backgroundColor: INK } },
    // A box's or a switch's label is a sentence, not a field's name, so it isn't semibold. The
    // switch's is part of the press target, so it is as tall as a control (44px).
    "checkbox-label": { base: { fontWeight: "var(--font-weight-normal)" } },
    "switch-label": { base: { fontWeight: "var(--font-weight-medium)", paddingBlock: "calc((var(--size-element-md) - 1lh) / 2)" } },

    // ── Choosing a view: tabs underline in ink; the segmented control is a pill with an ink choice ──
    tab: {
      base: { color: TEXT_2, fontWeight: "var(--font-weight-medium)", ":hover": { color: TEXT } },
      selected: { color: TEXT, fontWeight: "var(--font-weight-semibold)" },
    },
    "tab-indicator": { selected: { backgroundColor: TEXT } },
    // The track is the control's height and each choice 4px less, so at the large size a choice is a 44px press target.
    "segmented-control": {
      base: { borderRadius: "var(--radius-full)", backgroundColor: MIST, padding: "var(--spacing-0-5)" },
    },
    "segmented-control-item": {
      base: { borderRadius: "var(--radius-full)", color: TEXT_2, fontWeight: "var(--font-weight-medium)" },
      "size:sm": { height: "calc(var(--size-element-sm) - 4px)" },
      "size:md": { height: "calc(var(--size-element-md) - 4px)" },
      "size:lg": { height: "calc(var(--size-element-lg) - 4px)" },
      selected: { backgroundColor: INK, color: WHITE, boxShadow: "none" },
    },

    // ── What floats: one family ──────────────────────────────────────────────
    dialog: { base: { borderRadius: "var(--radius-page)", backgroundColor: WHITE } },
    "alert-dialog": { base: { borderRadius: "var(--radius-page)" } },
    "bottom-sheet": { base: { borderRadius: "var(--radius-page) var(--radius-page) 0 0", backgroundColor: WHITE } },
    drawer: { base: { backgroundColor: WHITE } },
    popover: { base: { ...floating, borderRadius: "var(--radius-container)" } },
    "hover-card": { base: { ...floating, borderRadius: "var(--radius-container)" } },
    "dropdown-menu": { base: { ...floating, borderRadius: "var(--radius-element)", padding: "var(--spacing-1-5)" } },
    "dropdown-menu-item": {
      base: { borderRadius: "var(--radius-inner)" },
      // The error red needs a ground of its own under the pointer: a grey tint over glass would take it to 3.8:1.
      "variant:destructive": { color: ERROR, ":focus": { backgroundColor: `var(--_menu-row-focus-paint, ${ERROR_WASH})` } },
    },
    "context-menu": { base: { ...floating, borderRadius: "var(--radius-element)" } },
    // A tooltip and a toast are ink already (the text and inverted-ground tokens), and Astryx
    // switches what is inside them to its on-dark colours by measuring the ground. So only their
    // shape is set here. An error toast is the one red: white reads on it at 5.6:1, but ink would
    // read at 3.4:1 too, which stops Astryx switching, so its text and icons are set to white here.
    tooltip: { base: { borderRadius: "var(--radius-inner)", fontWeight: "var(--font-weight-medium)" } },
    toast: {
      base: { borderRadius: "var(--radius-element)" },
      "type:error": {
        color: WHITE,
        "--color-text-primary": WHITE,
        "--color-text-secondary": WHITE,
        "--color-icon-primary": WHITE,
        "--color-icon-secondary": WHITE,
        "--color-overlay-hover": "rgb(255 255 255 / 0.14)",
        "--color-overlay-pressed": "rgb(255 255 255 / 0.22)",
        "--focus-outline-color": WHITE,
      },
    },

    // ── Status and progress ──────────────────────────────────────────────────
    "banner-icon": {
      "status:success": { color: JADE },
      "status:error": { color: ERROR },
    },
    banner: {
      // A banner in the flow of a page is a rounded box; one across the top of a page is square.
      "container:card": { borderRadius: "var(--radius-element)" },
      "container:section": { borderRadius: "0" },
      "status:info": { backgroundColor: MIST, color: INK },
      "status:success": { backgroundColor: WASH, color: INK },
      "status:warning": { backgroundColor: WHITE, color: INK, boxShadow: `inset 0 0 0 ${EDGE} ${INK}` },
      "status:error": { backgroundColor: ERROR_WASH, color: INK },
    },
    token: {
      base: { borderRadius: "var(--radius-full)", fontWeight: "var(--font-weight-semibold)", paddingInline: "var(--spacing-3)", gap: "var(--spacing-1-5)" },
    },
    // Live is a mint dot with a jade edge (mint alone is 1.5:1 on white); a draft is grey.
    "status-dot": {
      "variant:success": { backgroundColor: MINT, boxShadow: `inset 0 0 0 1.5px ${JADE}` },
      "variant:accent": { backgroundColor: MINT, boxShadow: `inset 0 0 0 1.5px ${JADE}` },
      "variant:neutral": { backgroundColor: FIELD },
      "variant:warning": { backgroundColor: INK },
    },
    // Steps: the track and the step you are on are ink (Astryx draws both in the accent, and mint
    // can't be read as a line). A finished step is given the site's own tick where it is used.
    stepper: { base: { "--color-accent": INK, "--color-on-accent": WHITE } },
    "step-indicator": {
      base: { fontWeight: "var(--font-weight-semibold)" },
    },
    // Progress is a line that has to be read, so its fill is jade, on a hairline-grey track.
    "progress-bar": { base: { "--color-background-muted": LINE } },
    "progress-bar-fill": { base: { backgroundColor: JADE } },
    skeleton: { base: { borderRadius: "var(--radius-inner)" } },

    // ── Empty states: a display-face title, never a grey icon alone ──────────
    "empty-state-title": {
      base: { fontFamily: "var(--font-family-heading)", letterSpacing: "-0.02em" },
    },
    "empty-state-description": { base: { color: TEXT_2 } },

    // ── The frame of the app (the lab's frame, decision 0033 at the confident level) ──
    // The top bar: white, a hairline, and padded so its first and last things sit on the content
    // line. An item is a pill: quiet text that turns ink under the pointer, on Astryx's own hover
    // tint; the current item is ink and semibold on Astryx's grey fill (--color-neutral, mist here).
    // The site header's own stylesheet (components/site/shell.css) is in a later layer, so until
    // job 2a's second milestone takes its padding out, the live header keeps its own gutter.
    "top-nav": {
      base: {
        backgroundColor: WHITE,
        borderBottomWidth: "1px",
        borderBottomStyle: "solid",
        borderBottomColor: LINE,
        // Satin (decision 0034): the hairline stays and a soft shadow falls on the page under it.
        boxShadow: "var(--exhbt-shadow-bar)",
        position: "relative",
        zIndex: "1",
        paddingInline: "max(var(--exhbt-gutter), calc((100% - var(--exhbt-content-width)) / 2 + var(--exhbt-gutter)))",
      },
    },
    "top-nav-item": {
      base: { color: TEXT_2, fontWeight: "var(--font-weight-medium)", borderRadius: "var(--radius-full)", ":hover": { color: TEXT } },
      selected: { color: TEXT, fontWeight: "var(--font-weight-semibold)" },
    },
    "app-shell": { base: { backgroundColor: WHITE } },
    // Links as the site draws them now: jade, a 2px underline that darkens under the pointer.
    link: {
      base: {
        textDecorationLine: "underline",
        textDecorationThickness: "2px",
        textUnderlineOffset: "4px",
        textDecorationColor: `color-mix(in srgb, ${JADE} 40%, transparent)`,
        ":hover": { textDecorationColor: JADE },
      },
    },
    divider: { base: { borderColor: LINE } },
  },

  // On ink (a toast, a tooltip, an ink band under Astryx's MediaTheme). Astryx flips the colour
  // scheme there and turns the accent white. This theme has one scheme, so what changes on ink is
  // said here: the accent stays mint, the ring, links and accents are mint, quiet text is the
  // site's on-ink grey, and a hover is a white tint. Type, links, buttons and dividers are what
  // goes on ink; a card, a token, a banner or a field keeps its light ground. None of it reaches a
  // person's page: a dark look (Night) is drawn from the look's own variables, not from Astryx's
  // dark surface, and its one Astryx button is recoloured by the look (.xp in app/globals.css).
  onDark: {
    tokens: {
      "--color-accent": MINT,
      "--color-on-accent": INK,
      "--focus-outline-color": MINT,
      "--color-text-accent": MINT,
      "--color-icon-accent": MINT,
      "--color-text-secondary": ON_INK,
      "--color-icon-secondary": ON_INK,
      "--color-border": "rgb(255 255 255 / 0.16)",
      "--color-overlay-hover": "rgb(255 255 255 / 0.14)",
      "--color-overlay-pressed": "rgb(255 255 255 / 0.22)",
    },
    components: {
      // The second button on ink is an outline: a white pill would outshine the mint one.
      button: { "variant:secondary": { backgroundColor: "transparent", color: WHITE, borderColor: WHITE, boxShadow: "none" } },
      link: {
        base: { textDecorationColor: `color-mix(in srgb, ${MINT} 55%, transparent)`, ":hover": { textDecorationColor: MINT } },
      },
      divider: { base: { borderColor: "rgb(255 255 255 / 0.16)" } },
    },
  },
});

export { MINT, MINT_PRESS, JADE, INK };
