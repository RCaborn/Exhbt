/**
 * The logo's drawing (docs/brand.md, decision 0052). The one copy: Logo.tsx and the link picture (lib/og/card.tsx) draw
 * from here, and scripts/logo-files.mjs saves the tab icon, Apple's icon, the emails' picture and docs/brand/ from it.
 * The grid is 220 to the tile's height, ten squares of 22, so every edge lands on a whole pixel at 20, 30 and 40px.
 */

/** The mint tile, 220 by 220. */
export const TILE = "M0 66C0 22 22 0 66 0h88c44 0 66 22 66 66v88c0 44-22 66-66 66H66C22 220 0 198 0 154z";
/** Both brackets, as filled shapes one square thick. */
export const FRAME = "M44 106V72a28 28 0 0 1 28-28H106a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H72a6 6 0 0 0-6 6V106a4 4 0 0 1-4 4H48a4 4 0 0 1-4-4zM176 114V148a28 28 0 0 1-28 28H114a4 4 0 0 1-4-4v-14a4 4 0 0 1 4-4H148a6 6 0 0 0 6-6V114a4 4 0 0 1 4-4H172a4 4 0 0 1 4 4z";
/** The dot, in the middle of the frame. */
export const DOT = { cx: 110, cy: 110, r: 22 };

/** The word, two squares to the right of the tile and standing on the frame's foot (y 176). With the tile it fills 792 by 220. */
export const WORD = "M319.2 178.7C300.9 178.7 264 172 264 122.9C264 89.8 281.9 63 317.3 63C351.2 63 368.5 86.4 365.6 125.2H289.9C290.3 132.8 291.6 158.7 319.4 158.7C330.8 158.7 341.5 153.9 343.7 138.1L367.5 141.9C364.1 166.9 346.2 178.7 319.2 178.7zM291 109.6H341.3C339.7 86.7 324.3 84.3 317.3 84.3C297.9 84.3 292.9 101.2 291 109.6zM367.1 176L403.5 121L367.1 66H398L419.7 107.1H422.1L443.5 66H474.3L438.1 121L474.7 176H443.8L422.1 134.9H419.7L398 176zM484 176V22H510.8V59.2C510.8 73 508.4 91.3 506.3 105.8H509.5C514.3 78.6 524.7 63 547.9 63C572.9 63 584.7 80.5 584.7 115.9V176H558V118.7C558 107.1 557.1 86 538.4 86C516.2 86 511.4 113.2 510.8 131.5V176zM671.7 178.7C650.8 178.7 639 165.7 634.6 142.9H631.9L632.3 176H609.3V22H636.1V60.9C636.1 72.5 634.2 86 631.7 100.3H635C638.8 82.4 647.7 63 672.5 63C699.3 63 715.7 85.6 715.7 121C715.7 153.9 701.4 178.7 671.7 178.7zM663.3 156.8C681.2 156.8 688.4 139.1 688.4 121.4C688.4 103.5 681.2 85.4 663.5 85.4C645.8 85.4 636.1 104.6 636.1 119.9V122.7C636.1 138.3 645.2 156.8 663.3 156.8zM771.6 178.3C752.4 178.3 737.4 170.1 737.4 140.6V87.5H722.7V67.5H730.5C740.8 66.6 744.8 63.2 746.1 54.3L747.5 44H763.3V66H791.6V87.5H763.3V139.1C763.3 149.7 768.6 154.3 777.7 154.3C781.9 154.3 787.2 153.5 792 150.1V174.9C784 177.5 777.5 178.3 771.6 178.3z";

/** The drawing for a mark on its own at 24px or less, on a grid of 16: the same parts, with one square of margin and not two. */
export const SMALL_TILE = "M0 5C0 1.5 1.5 0 5 0h6c3.5 0 5 1.5 5 5v6c0 3.5-1.5 5-5 5H5c-3.5 0-5-1.5-5-5z";
export const SMALL_FRAME = "M2 8V4a2 2 0 0 1 2-2h4v2H4v4zM14 8v4a2 2 0 0 1-2 2H8v-2h4V8z";
export const SMALL_DOT = { cx: 8, cy: 8, r: 2 };
