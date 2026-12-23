import type { NewThemeId } from "./portfolio-themes-new-types";

/*
 * How wide each letter of each new theme's heading face runs, in hundredths of its size, two characters of base 36 to a
 * letter, in the order of LETTERS. Written by scripts/name-widths.mjs from the faces themselves: run it, don't edit this.
 */
export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 -'.,&%£+−×/";
export const LETTER_WIDTHS: Record<NewThemeId, string> = {
  exhbt2: "1r1o1r1q1g1d1t1r0m0v1o19281v1u1l1u1o1m121q1g2c1m181h1g1k1h1k1h0z1j1i0l0m1g0l2c1i1k1k1k111e0y1i1e251f1h1a1o0p1h1k1m1k1n141o1o0l0v0c0k0g1w2k1x1818170w",
  plate: "231w1z271x1q252c1114261s2x25281u28201l1w231m2m231h1v1h1o1c1p1e121g1p0t0r1n0s2i1p1m1p1n1717121n1k281l1j1d1q1q1q1q1q1q1q1q1q1q0n0t0f0o0o24291q1m1m1m11",
  field: "231y1w251p1k22260u111x1l2g23281t281y1s1j221v2y1x1j1q1k1p1c1p1j121q1o0r0r1k0x2h1o1n1p1p151d141n1h2e1k1h1c1o1o1o1o1o1o1o1o1o1o0s180q0q0q232n1o1o1o1o0r",
  drawing: "1k1h1l1l19161o1n0o0v1i151z1m1o1g1q1j1f0z1k1d251k171c1e1e1a1e1a0t1d1e0m0n1b0m261e1c1e1e0w170t1e181t1b17131g0w1b1d1h1e1g171e1f0k100c0j0k1s221j1f1g1f0w",
  night2: "1a1c1c1h19121g1j0p0n1b151v1h1i1b1i1f15151g151o1f151714180y1a100q141a0m0m170l1y1b1518180w0v0q19111l12120z1a0w14111312141017140h170f0l0m1m1n1g1h1h1h0t",
  ledger2: "1v1u1s1x1o1j1z20161j1v1g2a201z1r1z1u1p1c1x1n2k1u1i1o1k1o1f1o1k0z1j1n0s0s1k0t2h1n1k1o1o131e111n1g291i1g1e1o1o1o1o1o1o1o1o1o1o0o140p0u0u1z2o1n1o1o1o17",
  logbook: "1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o1o",
  gallery: "1d1a1c1d110z1e1d0o0s1d0z1s1c1d1b1g1b180w1b161z1c13161a1a171a180t1a1b0n0n190n201b191a1a0u150s1b161r1a15101d0x191b1f1b1d181a1c0g0z0d0k0l1r1z1f1c1c1c0x",
};
