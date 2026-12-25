import { test } from "@playwright/test";
import { gainsaid } from "../lib/graphs/gainsaid";
import { calcOf, cutsOf } from "../lib/graphs/forms/tracks-bode";
import { stripsOf } from "../lib/graphs/forms/tracks-say";
import { graph, needs, offered, read, round, spares, type File, type Row } from "./fixtures/graphs/cases/r13-a-kit";
import { is } from "./graphs";

/** Gain and phase over one scale of frequency, beside the curves worked out from a circuit's parts, with the two cut-offs marked through both. */
test("gain and phase over one scale of frequency, beside the curves worked out from a circuit's parts, with the two cut-offs marked through both", async () => {
  const F = [30, 50, 80, 130, 200, 300, 450, 600, 800, 1000, 1300, 1800, 2600, 4000, 7000, 12000],
    rc = (name: string, fc: number, text: string, head: Row = ["Frequency (Hz)", "Vin (V)", "Vout (V)", "Phase (deg)"], high = false): File => ({
      name,
      head,
      rows: F.map((f): Row => {
        const u = high ? fc / f : f / fc;
        return [f, 2, round(2 / Math.sqrt(1 + u * u), 4), round((high ? 1 : -1) * ((Math.atan(u) * 180) / Math.PI), 1)];
      }),
      text,
    }),
    a = await needs(
      rc(
        "rc_low",
        720,
        "# An RC filter\n\nGain in dB is 20 log10(Vout/Vin). The calculated cut-off is 796 Hz. The measured -3 dB cut-off was 720 Hz, below the calculated one.",
      ),
      "strips",
      "The measured cut-off was 10% below the calculated one",
      { edit: { part: "m0", row: 8, to: -200 } },
    ),
    b = await needs(
      rc("speaker", 2000, "# A speaker crossover\n\nGain in dB from Vout and Vin, and phase, at sixteen frequencies."),
      "strips",
      "Gain and phase both fell as frequency rose",
      { spare: ["edit"] },
    ),
    c = await needs(
      rc("mic", 300, "# A microphone input\n\nGain in dB and phase at sixteen frequencies. Gain rose with frequency.", undefined, true),
      "strips",
      "Gain rose with frequency",
      { spare: ["edit"] },
    ),
    d = await needs(
      {
        name: "analyser",
        head: ["Freq (Hz)", "Gain (dB)", "Phase (deg)"],
        rows: F.map((f): Row => [f, round(-10 * Math.log10(1 + (f / 900) ** 2), 2), round((-Math.atan(f / 900) * 180) / Math.PI, 1)]),
        text: "# From an analyser\n\nGain in dB and phase against frequency for one amplifier.",
      },
      "strips",
      "Gain fell as frequency rose",
      { spare: ["edit"] },
    );
  if (a) {
    const G = graph(a),
      k = cutsOf(G);
    is("rc: both cut-offs are the write-up's", !!k?.cut && Math.abs(k.cut - 720) < 6 && Math.abs(k.design - 796) < 2, JSON.stringify(k));
    is(
      "rc: phase has a calculated curve too",
      stripsOf(G).every((s) => !!calcOf(G, s)),
    );
    is(
      "rc: above for below is caught",
      !!gainsaid(a, "The measured cut-off was above the calculated one") && !gainsaid(a, "The measured cut-off was below the calculated one"),
    );
  }
  for (const [n, g] of [
    ["speaker", b],
    ["mic", c],
    ["analyser", d],
  ] as const)
    if (g)
      is(
        `${n}: with no calculated curve none is drawn`,
        !cutsOf(graph(g)) &&
          stripsOf(graph(g))
            .map((s) => s.name)
            .join() === "Gain,Phase",
        stripsOf(graph(g))
          .map((s) => s.name)
          .join(),
      );
  const says = async (f: File) =>
    offered(await read(f))
      .map((o) => o.says)
      .join();
  is(
    "a phase of the moon has no gain",
    !/gain/.test(
      await says({
        name: "moon",
        head: ["Date", "Moon phase (%)", "Moths", "Temperature (C)"],
        rows: F.map((_, i): Row => [`2024-06-${String(i + 1).padStart(2, "0")}`, i * 6, 40 - i, 12 + (i % 4)]),
        text: "# Moths\n\nMoon phase, moths and temperature each night.",
      }),
    ),
  );
  is(
    "gain alone is the curve's",
    !/phase/.test(
      await says({ ...rc("gain_only", 720, "# Gain\n\nGain in dB from Vout and Vin."), head: ["Frequency (Hz)", "Vin (V)", "Vout (V)", "Hum (mV)"] }),
    ),
  );
  is(
    "volts with nobody speaking of decibels stay volts",
    !/gain/.test(await says(rc("volts", 720, "# Volts\n\nVin, Vout and phase at each frequency."))),
  );
  await spares(
    {
      name: "pitch",
      head: ["Note", "Frequency (Hz)", "Loudness (dB)"],
      rows: ["C", "E", "D", "G", "F", "A"].map((n, i): Row => [n, [262, 330, 294, 392, 349, 440][i]!, 60 + i]),
      text: "# Six notes\n\nFrequency and loudness of six notes.",
    },
    "notes in no order of frequency",
  );
});
