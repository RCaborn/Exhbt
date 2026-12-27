import { test } from "@playwright/test";
import { formOf, read } from "../lib/graphs/forms/all";
import { dice, hold, type Case, type Miss, type Rows } from "./fixtures/graphs/cases/r13-c-kit";
import { is } from "./graphs";

/** One thing read all the way round a circle. */
test("one thing read all the way round a circle", async () => {
  const turn = (step: number, f: (a: number) => (string | number)[], to = 360): Rows =>
      Array.from({ length: Math.floor(to / step) + 1 }, (_, i) => f(i * step)),
    rad = (a: number) => (a * Math.PI) / 180,
    d = dice(31),
    C: Case[] = [
      {
        name: "an aerial's gain",
        file: "aerial.csv",
        rows: [["azimuth_deg", "gain_dBi"], ...turn(10, (a) => [a, (9 - 16 * Math.sin(rad(a) / 2) ** 2 + d.n(0, 0.3)).toFixed(1)])],
        report:
          "# Does my home-made aerial point where I want it?\n\nI turned a Yagi aerial through a full circle in 10 degree steps and measured its gain. In front (0 degrees) it gave about 9 dBi. Directly behind it was about 16 dB down.",
        told: { title: "The aerial sends least from behind", measure: "Gain, dBi" },
        says: ["37 readings"],
        false: ["The aerial sends most from behind"],
      },
      {
        name: "a loudspeaker at two pitches",
        file: "speaker.csv",
        rows: [
          ["angle_deg", "200Hz_dB", "4kHz_dB"],
          ...turn(20, (a) => [
            a,
            (84 - 4 * Math.sin(rad(a) / 2) ** 2 + d.n(0, 0.2)).toFixed(1),
            (85 - 24 * Math.sin(rad(a) / 2) ** 2 + d.n(0, 0.3)).toFixed(1),
          ]),
        ],
        report:
          "# Where should people sit?\n\nI measured a loudspeaker's polar response all the way round at 200 Hz and 4 kHz. Low notes went everywhere. At 4 kHz the back was about 24 dB quieter than the front.",
        told: { title: "High notes at 4 kHz were lost behind the speaker", measure: "Level, dB" },
        says: ["4 kHz", "200 Hz", "quieter behind"],
        false: ["At 4 kHz the speaker was louder behind than in front"],
      },
      {
        name: "a lamp, one row for each angle and shade",
        file: "lamp.csv",
        rows: [
          ["angle_deg", "shade", "candela"],
          ...["clear", "frosted"].flatMap((s) =>
            turn(15, (a) => [
              a,
              s,
              Math.round(s === "clear" ? 420 - 300 * Math.sin(rad(a) / 2) ** 2 + d.n(0, 4) : 260 - 30 * Math.sin(rad(a) / 2) ** 2 + d.n(0, 3)),
            ]),
          ),
        ],
        report:
          "# Which shade spreads the light?\n\nI measured a desk lamp all round, every 15 degrees, with a clear shade and a frosted one, and drew a polar plot. The frosted shade was nearly even.",
        told: { title: "The frosted shade spread light evenly all round", measure: "Light, cd" },
        says: ["frosted", "clear"],
        false: [],
      },
      {
        name: "a fan's noise with one angle missed",
        file: "fan.csv",
        rows: [
          ["bearing_deg", "level_dB"],
          ...turn(30, (a) => [a, (61 - 7 * Math.sin(rad(a)) ** 2 + d.n(0, 0.2)).toFixed(1)]).filter((r) => r[0] !== 210),
        ],
        report:
          "# Where is a fan loudest?\n\nI walked the whole circle round a fan with a sound meter, every 30 degrees. The reading at 210 degrees was spoilt by a van. To the sides, at 90 and 270 degrees, it was about 7 dB quieter.",
        told: { title: "The fan was quietest at its sides", measure: "Level, dB" },
        says: ["12 readings"],
        false: ["The fan was loudest at its sides"],
      },
    ],
    N: Miss[] = [
      {
        name: "how far a pendulum was pulled",
        file: "pendulum.csv",
        rows: [["angle_deg", "period_s"], ...Array.from({ length: 12 }, (_, i) => [5 + i * 5, (1.4 + 0.002 * i).toFixed(3)])],
        report: "# Does a bigger swing take longer?\n\nI let a pendulum go from 5 to 60 degrees and timed a full turn there and back.",
      },
      {
        name: "a solar panel's tilt",
        file: "tilt.csv",
        rows: [["tilt_deg", "power_W"], ...Array.from({ length: 19 }, (_, i) => [i * 5, Math.round(200 * Math.cos(rad(i * 5 - 35)))])],
        report: "# Which tilt is best?\n\nI tilted a panel from flat to upright.",
      },
      {
        name: "two readings of two kinds round a turn",
        file: "crank.csv",
        rows: [
          ["crank_angle_deg", "lift_mm", "torque_Nm"],
          ...turn(10, (a) => [a, Math.max(0, 8 * Math.sin(rad(a))).toFixed(2), (30 * Math.sin(rad(2 * a))).toFixed(1)]),
        ],
        report: "# What does a cam do in one turn?\n\nI measured lift and torque over the crank's turn.",
      },
      {
        name: "which way the wind blew, day by day",
        file: "wind.csv",
        rows: [
          ["day", "direction_deg", "speed_mph"],
          ...Array.from({ length: 60 }, (_, i) => [i + 1, Math.floor(d.u() * 360), (4 + d.u() * 20).toFixed(1)]),
        ],
        report: "# Is the west wind stronger?\n\nI kept a weather diary for sixty days.",
      },
    ];
  const G = await hold("round", C, N);
  {
    const g = G.get("a loudspeaker at two pitches")!,
      V = formOf("round")!.facts(read(g)),
      v = V.find((f) => /4.?kHz/.test(f.key) && /180/.test(f.key));
    is(
      "the number for behind is the title's own line's",
      !!v && Math.abs(Math.abs(v.value) - 24) < 1.5,
      JSON.stringify(V.map((f) => [f.key, f.value])).slice(0, 300),
    );
  }
});
