import type { Case } from "./tables";
/** Made-up scores of the kind students draw as a radar: a few things on the same several counts. */
const skills = ["Pace", "Shooting", "Passing", "Dribbling", "Defending", "Physical"];
const cheese: [string, number[]][] = [
    ["Farmhouse", [7.2, 5.1, 3.4, 6.8, 4.0, 5.5, 6.1]],
    ["Block", [4.1, 6.6, 2.0, 3.9, 6.9, 5.2, 3.8]],
    ["Vegan", [3.0, 5.9, 5.8, 2.2, 5.1, 3.6, 2.9]],
  ],
  tastes = ["Nutty", "Salty", "Sour", "Aroma", "Creamy", "Aftertaste", "Crumbly"];
const cities = ["Leeds", "Hull", "Cardiff", "Belfast", "Dundee"];
export const WHEEL: Record<string, Case> = {
  players: {
    title: "Bell is the strongest defender by a long way",
    rowIs: "player",
    rowsAre: "players",
    rows: [
      ["Player", ...skills],
      ["Hart", 88, 61, 74, 81, 45, 70],
      ["Okoro", 72, 85, 66, 70, 38, 82],
      ["Bell", 64, 52, 83, 68, 84, 77],
    ],
    report:
      "# Three players on six skills\n\nI scored three players out of 100 on six skills and drew them on a radar chart. Bell is the strongest defender by a long way.",
  },
  course: {
    title: "Speaking rose most over the ten-week course",
    rowIs: "skill",
    rowsAre: "skills",
    rows: [
      ["Skill", "Before", "After"],
      ["Listening", 3.1, 4.2],
      ["Speaking", 2.4, 4.0],
      ["Planning", 3.0, 3.6],
      ["Writing", 3.9, 4.1],
      ["Teamwork", 3.3, 4.4],
      ["Leading", 2.1, 2.9],
    ],
    report:
      "# Did the course help?\n\nThirty volunteers rated six skills from 1 to 5 before and after a ten-week course. The spider diagram shows every skill rising, speaking most.",
  },
  cheeses: {
    title: "Farmhouse cheddar is the nuttiest, and block is the creamiest",
    rowIs: "score",
    rowsAre: "scores",
    rows: [["Tasting panel, 12 people"], ["Cheese", "Taste", "Mean score"], ...tastes.flatMap((t, k) => cheese.map(([c, v]) => [c, t, v[k]!]))],
    report: "# Three cheddars on a radar plot\n\nTwelve people scored three cheddars from 0 to 10 for seven tastes.",
  },
  cities: {
    title: "Cardiff scores highest on 4 of 8 needs",
    rowIs: "city",
    rowsAre: "cities",
    rows: [
      ["Need", ...cities, "Average"],
      ...(
        [
          ["Housing", 61, 70, 74, 66, 72],
          ["Transport", 72, 48, 69, 55, 51],
          ["Green space", 58, 55, 81, 63, 70],
          ["Safety", 60, 57, 68, 71, 66],
          ["Jobs", 78, 52, 70, 64, 55],
          ["Healthcare", 66, 63, 73, 60, 71],
          ["Culture", 80, 59, 82, 77, 68],
          ["Air quality", 49, 62, 64, 70, 76],
        ] as [string, ...number[]][]
      ).map((r) => [...r, Math.round((r.slice(1) as number[]).reduce((a, b) => a + b, 0) / 5)]),
    ],
    report:
      "# Which city meets the most needs?\n\nEach city was scored out of 100 on eight needs. A radar chart was hard to read with five cities on it.",
  },
  kitchens: {
    title: "Design B beats design A on every measure except cleaning",
    rowIs: "design",
    rowsAre: "designs",
    rows: [
      ["Design", "Reach (1-7)", "Storage (1-7)", "Cleaning (1-7)", "Light (1-7)", "Noise (1-7)"],
      ["Design A", 3, 4, 6, 2, 3],
      ["Design B", 6, 5, 4, 5, 4],
    ],
    report: "# Two kitchens for a wheelchair user\n\nI rated each design from 1 to 7 on five measures and put them on a spider chart.",
  },
  drinks: {
    title: "Kombucha is the least sweet of the four drinks",
    rowIs: "drink",
    rowsAre: "drinks",
    rows: [
      ["", "Sweet", "Fizzy", "Bitter", "Fruity", "Refreshing", "Smooth", "Strong", "Sharp", "Light", "Fresh"],
      ["Cola", "8.1", "7.0", "2.2", "1.9", "6.0", "5.5", "6.6", "3.0", "2.8", "3.4"],
      ["Kombucha", "2.6", "5.4", "5.1", "4.8", "", "3.2", "5.9", "7.7", "6.1", "6.0"],
      ["Lemonade", "7.4", "6.8", "1.5", "7.1", "7.8", "5.0", "3.1", "6.2", "6.6", "7.0"],
      ["Iced tea", "5.5", "0.4", "4.4", "3.6", "7.1", "6.9", "4.2", "3.3", "7.2", "5.8"],
    ],
    report: "# Four drinks\n\nPeople rated ten tastes out of 10. I made a radar graph for each drink.",
  },
};
export const NOT_WHEEL: Record<string, { rows: (string | number)[][]; report?: string }> = {
  phones: {
    rows: [
      ["Phone", "Price (£)", "Weight (g)", "Battery (h)", "Storage (GB)"],
      ["Alpha", 499, 171, 18, 128],
      ["Beta", 899, 203, 26, 256],
      ["Gamma", 299, 188, 22, 64],
    ],
    report: "# Which phone is best?\n\nI compared three phones on a radar chart.",
  },
  unnamed: {
    rows: [
      ["Player", ...skills],
      ["Hart", 88, 61, 74, 81, 45, 70],
      ["Okoro", 72, 85, 66, 70, 38, 82],
    ],
    report: "# Two players\n\nI scored two players out of 100 on six skills.",
  },
  rain: {
    rows: [
      ["Station", "June", "July", "August"],
      ["Eskdale", 91, 84, 120],
      ["Leuchars", 51, 60, 44],
      ["Kew", 38, 41, 55],
    ],
    report: "# Rain by radar\n\nThe weather radar and three gauges agreed. Rain is scored out of nothing.",
  },
  lone: {
    rows: [
      ["Skill", "Score"],
      ["Listening", 3],
      ["Speaking", 4],
      ["Planning", 2],
      ["Writing", 5],
    ],
    report: "# My own skills\n\nI scored myself from 1 to 5 and drew a radar chart.",
  },
  change: {
    rows: [
      ["Site", "Growth", "Colour", "Height"],
      ["Bed 1", -2.1, 3, 1.4],
      ["Bed 2", 1.8, -2, 3],
      ["Bed 3", 4, 1, -1],
    ],
    report: "# Change in three beds\n\nScores on a radar chart, from -5 to 5.",
  },
  stars: {
    rows: [
      ["Star", "Magnitude", "Distance", "Colour index"],
      ["Vega", 0.03, 25, 0.0],
      ["Rigel", 0.13, 860, 0.03],
      ["Mira", 3.04, 300, 1.53],
    ],
    report: "# A star chart of three stars\n\nI plotted a star chart for March.",
  },
};
