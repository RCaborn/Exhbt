import { test } from "@playwright/test";
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { placeIn } from "../lib/graphs/forms/maps";
import { degrees, gridRef } from "../lib/graphs/forms/ground";
import { places } from "../lib/graphs/forms/places";
import { speak, table } from "../components/graphs/draw";
import { read } from "../lib/graphs/forms/all";
import { fill } from "../components/graphs/draw/text";
import { recounted } from "../lib/graphs/recount";
import { cases } from "./fixtures/graphs/cases/places-cases";
import { road } from "./fixtures/graphs/cases/places-road";
import { drawn, edited, keeps, material, seen } from "./fixtures/graphs/cases/forms-kit";
import { is } from "./graphs";

/** Maps: every made-up project of places-cases.ts through the whole contract, and what a map must refuse. The neighbours are real borders, from memory. */
test("the places form: what it is offered for, what it draws and says, and what it won't draw", async () => {
  /* places that share a border stand beside each other, wherever squares allow it */
  const L: Record<string, string> = {
    london:
      "Enfield:Barnet,Haringey,Waltham Forest|Barnet:Harrow,Brent,Camden,Haringey|Haringey:Waltham Forest,Hackney,Islington,Camden|Waltham Forest:Redbridge,Newham,Hackney|Harrow:Hillingdon,Ealing,Brent|Hillingdon:Ealing,Hounslow|Ealing:Brent,Hounslow,Hammersmith and Fulham|Brent:Camden,Westminster,Kensington and Chelsea,Hammersmith and Fulham|Camden:Islington,City of London,Westminster|Islington:Hackney,City of London|Hackney:Tower Hamlets,Newham,City of London|Redbridge:Havering,Barking and Dagenham,Newham|Havering:Barking and Dagenham|Barking and Dagenham:Newham|Newham:Tower Hamlets|Tower Hamlets:City of London|Westminster:City of London,Kensington and Chelsea|Kensington and Chelsea:Hammersmith and Fulham|Hounslow:Richmond upon Thames,Hammersmith and Fulham|Richmond upon Thames:Wandsworth,Kingston upon Thames|Wandsworth:Lambeth,Merton,Kingston upon Thames|Lambeth:Southwark,Merton,Croydon|Southwark:Lewisham,Bromley|Lewisham:Greenwich,Bromley|Greenwich:Bexley,Bromley|Bexley:Bromley|Bromley:Croydon|Croydon:Sutton,Merton|Merton:Sutton,Kingston upon Thames|Sutton:Kingston upon Thames",
    wales:
      "Isle of Anglesey:Gwynedd|Gwynedd:Conwy,Powys,Ceredigion|Conwy:Denbighshire|Denbighshire:Flintshire,Wrexham,Powys|Flintshire:Wrexham|Powys:Wrexham,Ceredigion,Carmarthenshire,Neath Port Talbot,Rhondda Cynon Taf,Merthyr Tydfil,Blaenau Gwent,Monmouthshire,Caerphilly|Ceredigion:Pembrokeshire,Carmarthenshire|Pembrokeshire:Carmarthenshire|Carmarthenshire:Swansea,Neath Port Talbot|Swansea:Neath Port Talbot|Neath Port Talbot:Bridgend,Rhondda Cynon Taf|Bridgend:Vale of Glamorgan,Rhondda Cynon Taf|Vale of Glamorgan:Cardiff,Rhondda Cynon Taf|Cardiff:Newport,Caerphilly,Rhondda Cynon Taf|Rhondda Cynon Taf:Merthyr Tydfil,Caerphilly|Merthyr Tydfil:Caerphilly|Caerphilly:Blaenau Gwent,Torfaen,Newport|Blaenau Gwent:Torfaen,Monmouthshire|Torfaen:Newport,Monmouthshire|Newport:Monmouthshire",
    states:
      "WA:ID,OR|OR:ID,NV,CA|ID:MT,WY,UT,NV|MT:ND,SD,WY|ND:MN,SD|SD:MN,IA,NE,WY|MN:WI,IA|WI:MI,IL,IA|MI:OH,IN|NV:CA,AZ,UT|UT:WY,CO,AZ|WY:NE,CO|CO:NE,KS,OK,NM|NE:IA,MO,KS|IA:IL,MO|IL:IN,KY,MO|IN:OH,KY|OH:PA,WV,KY|PA:NY,NJ,DE,MD,WV|NY:NJ,CT,MA,VT|VT:NH,MA|NH:ME,MA|MA:RI,CT|CT:RI|NJ:DE|DE:MD|MD:DC,VA,WV|DC:VA|WV:VA,KY|VA:NC,TN,KY|KY:TN,MO|MO:KS,OK,AR,TN|KS:OK|AZ:CA,NM|NM:TX,OK|OK:TX,AR|TX:AR,LA|AR:LA,MS,TN|LA:MS|MS:AL,TN|AL:GA,FL,TN|GA:FL,SC,NC,TN|NC:SC,TN",
    scotland:
      "Highland:Moray,Argyll and Bute,Perth and Kinross,Aberdeenshire|Moray:Aberdeenshire|Aberdeenshire:Aberdeen City,Angus,Perth and Kinross|Angus:Dundee City,Perth and Kinross|Dundee City:Perth and Kinross|Perth and Kinross:Stirling,Fife,Clackmannanshire,Argyll and Bute|Stirling:Argyll and Bute,Clackmannanshire,Falkirk,West Dunbartonshire,East Dunbartonshire,North Lanarkshire|Fife:Clackmannanshire|Argyll and Bute:West Dunbartonshire|West Dunbartonshire:East Dunbartonshire,Glasgow City,Renfrewshire|East Dunbartonshire:Glasgow City,North Lanarkshire|Falkirk:North Lanarkshire,West Lothian|North Lanarkshire:Glasgow City,South Lanarkshire,West Lothian|West Lothian:City of Edinburgh,South Lanarkshire,Scottish Borders|City of Edinburgh:Midlothian,East Lothian,Scottish Borders|Midlothian:East Lothian,Scottish Borders|East Lothian:Scottish Borders|Scottish Borders:Dumfries and Galloway,South Lanarkshire|South Lanarkshire:Glasgow City,East Renfrewshire,East Ayrshire,Dumfries and Galloway|Glasgow City:Renfrewshire,East Renfrewshire|Renfrewshire:Inverclyde,East Renfrewshire,North Ayrshire|Inverclyde:North Ayrshire|East Renfrewshire:North Ayrshire,East Ayrshire|North Ayrshire:East Ayrshire,South Ayrshire|East Ayrshire:South Ayrshire,Dumfries and Galloway|South Ayrshire:Dumfries and Galloway",
    europe:
      "Portugal:Spain|Spain:France,Andorra|France:Andorra,Monaco,Italy,Switzerland,Germany,Luxembourg,Belgium|Belgium:Netherlands,Germany,Luxembourg|Netherlands:Germany|Germany:Denmark,Poland,Czechia,Austria,Switzerland,Luxembourg|Switzerland:Italy,Austria,Liechtenstein|Austria:Italy,Czechia,Slovakia,Hungary,Slovenia,Liechtenstein|Italy:Slovenia,San Marino,Vatican City|Slovenia:Croatia,Hungary|Croatia:Hungary,Serbia,Bosnia and Herzegovina,Montenegro|Hungary:Slovakia,Ukraine,Romania,Serbia|Slovakia:Czechia,Poland,Ukraine|Czechia:Poland|Poland:Ukraine,Belarus,Lithuania,Russia|Lithuania:Latvia,Belarus,Russia|Latvia:Estonia,Belarus,Russia|Estonia:Russia|Belarus:Russia,Ukraine|Ukraine:Russia,Moldova,Romania|Moldova:Romania|Romania:Bulgaria,Serbia|Bulgaria:Serbia,North Macedonia,Greece,Turkey|Serbia:Bosnia and Herzegovina,Montenegro,Kosovo,North Macedonia|Montenegro:Albania,Bosnia and Herzegovina,Kosovo|Kosovo:Albania,North Macedonia|Albania:North Macedonia,Greece|North Macedonia:Greece|Greece:Turkey|Turkey:Georgia,Armenia|Georgia:Armenia,Azerbaijan,Russia|Armenia:Azerbaijan|Norway:Sweden,Finland|Sweden:Finland|Finland:Russia|Ireland:United Kingdom",
    "northern-ireland":
      "Derry City and Strabane:Causeway Coast and Glens,Mid Ulster,Fermanagh and Omagh|Causeway Coast and Glens:Mid and East Antrim,Mid Ulster|Mid and East Antrim:Antrim and Newtownabbey,Mid Ulster,Belfast|Antrim and Newtownabbey:Mid Ulster,Belfast,Lisburn and Castlereagh|Mid Ulster:Fermanagh and Omagh,Armagh City Banbridge and Craigavon|Belfast:Lisburn and Castlereagh,Ards and North Down|Lisburn and Castlereagh:Ards and North Down,Newry Mourne and Down,Armagh City Banbridge and Craigavon|Newry Mourne and Down:Armagh City Banbridge and Craigavon,Ards and North Down",
  };
  const LEAST: Record<string, number> = { london: 0.94, wales: 0.9, states: 0.83, scotland: 0.8, europe: 0.8, "northern-ireland": 1 };
  for (const [id, rows] of Object.entries(L)) {
    const all = rows.split("|").flatMap((r) => {
        const [a, b] = r.split(":");
        return b!.split(",").map((q) => [a!, q] as const);
      }),
      lost = all.filter(([a, b]) => !placeIn(id, a) || !placeIn(id, b)),
      close = all.filter(([a, b]) => {
        const p = placeIn(id, a),
          q = placeIn(id, b);
        return !!p && !!q && Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) <= 1;
      });
    is(`${id}: every neighbour has a name it knows`, !lost.length, lost.join("; "));
    is(`${id}: ${Math.round(LEAST[id]! * 100)}% of real borders touch`, close.length / all.length >= LEAST[id]!, `${close.length} of ${all.length}`);
  }

  /* coordinates, however they are written */
  const about = (a: number | null, b: number, by = 1e-4) => a !== null && Math.abs(a - b) < by;
  is("51.5 N", about(degrees("51.5 N"), 51.5));
  is("0.12W", about(degrees("0.12W"), -0.12));
  is("51\u00b030'36\"N", about(degrees("51\u00b030'36\"N"), 51.51));
  is("a minus sign of its own", about(degrees("\u22123.19"), -3.19));
  is("a place name is no angle", degrees("Bath") === null && degrees("500") === null);
  const G = (r: string, e: number, n: number, by = 100) => {
    const q = gridRef(r);
    is(`${r} is ${e}, ${n}`, !!q && Math.abs(q.e - e) <= by && Math.abs(q.n - n) <= by, JSON.stringify(q));
  };
  G("TQ 301 804", 530100, 180400);
  G("SV 9 1", 95000, 15000, 5000);
  G("NT25737349", 325730, 673490, 10);
  G("HU 47 41", 447500, 1141500, 500);
  G("O 159 340", 315900, 234000);
  is("a code of an area is no grid reference", gridRef("E09000030") === null);

  /* every project, at every width and in every look */
  const got = new Map<string, NonNullable<ReturnType<typeof drawn>>>(),
    title = (g: { recipe: any }) => fill(g.recipe.title, g.recipe);
  for (const c of cases) {
    const g = drawn("places", await c.m(), c.told, c.which ?? 0);
    keeps(c.id, g, c.keep ?? {});
    if (g) got.set(c.id, g);
  }

  /* one group emptied by hand, the one the title is about */
  for (const [id, lead1] of [
    ["codes", "inner"],
    ["nests", "sand martin"],
    ["world", "africa"],
  ] as const) {
    const g = got.get(id)!,
      part = id === "codes" ? "n" : id === "nests" ? "x" : "v",
      grp = g.data!.cols.find((c) => c.name === "group")!,
      L = grp.levels!.findIndex((l) => l.toLowerCase() === lead1),
      q = {
        ...g,
        data: { ...g.data!, cols: g.data!.cols.map((c) => (c.name === part ? { ...c, v: c.v!.map((v, i) => (grp.v![i] === L ? null : v)) } : c)) },
      };
    let said = "";
    try {
      const h = recounted(q);
      said = `${seen(h)} ${JSON.stringify(table(h))} ${speak(h)}`;
    } catch (e) {
      said = `undefined ${e}`;
    }
    is(`${id}: with every number of ${lead1} gone it still holds`, L >= 0 && !/NaN|undefined|Infinity/.test(said), said.slice(0, 400));
  }

  /* what the numbers come to: a rate over the people of all the places together, never the middle of their rates */
  const facts = (g: any) => new Map(places.facts(read(g)).map((f) => [f.key, f.value])),
    four = await material(
      "clubs.csv",
      [
        ["Nation", "Clubs", "Population", "Side"],
        ["England", 560, 56000000, "South"],
        ["Scotland", 110, 5500000, "North"],
        ["Wales", 31, 3100000, "South"],
        ["NI", 38, 1900000, "North"],
      ],
      "# Clubs\n\nI counted clubs per 100,000 people. Northern Ireland had 2.0.",
    ),
    clubs = drawn("places", four, { title: "Northern Ireland has the most clubs for its people, 2.0", strong: ["Northern Ireland"] });
  is("four nations make a map", !!clubs);
  if (clubs) {
    const F = facts(clubs);
    is("a count is over the people who live there", Math.abs(F.get("at:Northern Ireland")! - 2) < 1e-9 && Math.abs(F.get("at:England")! - 1) < 1e-9);
    is(
      "a group's rate is all its count over all its people",
      Math.abs(F.get("group:North")! - (148 / 7400000) * 1e5) < 1e-9,
      String(F.get("group:North")),
    );
    is("the title stands", title(clubs).startsWith("Northern Ireland"), title(clubs));
    const after = recounted(edited(clubs, { part: "n", row: 3, to: 57 })),
      under = recounted(edited(clubs, { part: "n", row: 3, to: 9 }));
    is("an edited count changes the title's number", title(after).includes("3.0"), title(after));
    is("a title an edit makes untrue gives way", !/^Northern Ireland/.test(title(under)), title(under));
  }
  /* a place the file hasn't got has an empty square, and is said to have none */
  const states = got.get("states");
  is(
    "a state that is missing is named, and has no number",
    !!states &&
      /No figure for the District of Columbia/.test(seen(states)) &&
      places.table(read(states)).rows.some((r) => r[0] === "District of Columbia" && r.at(-1) === "No figure"),
  );
  const lon = got.get("codes");
  is("the count of the empty squares is right", !!lon && /2 empty boroughs have no figure/.test(seen(lon)));

  /* most of a table's places copied out: the map of all of them is drawn, and a number that is on no square is refused */
  const wal = await cases.find((c) => c.id === "wales")!.m(),
    whole = got.get("wales"),
    given = whole ? [...facts(whole)].filter(([k]) => k.startsWith("at:")).map(([k, v]) => ({ name: k.slice(3), v })) : [],
    copy = (rows: { name: string; v: number }[], kind = "dots") =>
      places.fromCopied!(
        {
          kind,
          measure: "Number",
          across: [{ name: "Number" }],
          rows: rows.map((r) => ({ name: r.name, cells: [{ v: Math.round(r.v * 10) / 10, dp: 1 }] })),
          rowIs: "council",
          rowsAre: "councils",
          strong: [],
          title: "",
          from: {},
          leftOut: [],
        } as any,
        { m: wal } as any,
      ),
    of1 = (m: ReturnType<typeof copy>) => (m && "g" in m ? m.g.recipe.form : null);
  is("22 councils were given", given.length === 22, String(given.length));
  is("the copied councils become the map", of1(copy(given.slice(0, 15))) === "places");
  is("five of them stay what they were asked to be", copy(given.slice(0, 5)) === null);
  is("a number of their own is refused", copy(given.map((q, i) => (i === 3 ? { ...q, v: q.v + 1 } : q))) === null);
  is("lines are left alone", copy(given, "lines") === null);

  /* from the files to the picture by the road the site takes: what the model is told, an answer that picks one, the finished graph */
  for (const c of cases) {
    const r = await road(c),
      g = got.get(c.id);
    is(`${c.id}: a map is among what the model may pick`, !!r.pick && r.block.includes(`${r.pick.id} `), r.block);
    is(`${c.id}: the answer comes out as the map`, r.form === "places" && !!g && r.title === title(g), `${r.form}: ${r.title}`);
    is(`${c.id}: something is asked only where the title gave way`, r.asked.length > 0 === (g?.recipe.origin === "code"), r.asked.join(" | "));
    is(
      `${c.id}: each picture is told whole`,
      !/ (?:per|for|of|in|by|a|the),/.test(r.block) && r.block.split("\n").every((l) => l.split(": ").slice(1).join(": ").split(/\s+/).length <= 16),
      r.block,
    );
  }
  {
    const r = await road(cases.find((c) => c.id === "complaints")!);
    is("a column of codes like C1042 is no column of grid references", !/to scale/.test(r.block), r.block);
  }

  {
    const m = await material(
        "wells.csv",
        [
          ["Council", "Wells", "Population"],
          ["Cardiff", 40, 360000],
          ["Swansea", 31, 240000],
          ["Newport", 20, 160000],
          ["Powys", 90, 133000],
          ["Conwy", 24, 115000],
          ["Gwynedd", 21, 117000],
          ["Torfaen", 14, 92000],
          ["Bridgend", 19, 145000],
          ["Flintshire", 18, 155000],
          ["Wrexham", 17, 135000],
          ["Caerphilly", 16, 176000],
          ["Neath Port Talbot", 15, 142000],
        ],
        "# Wells\n\nI left Powys out of the comparison. It has springs, which I counted by mistake.",
      ),
      g = drawn("places", m, { title: "Conwy has the most wells for its people", strong: ["Conwy"] });
    is(
      "a place the write-up leaves out is struck through, and its reason has a subject",
      !!g && /Without Powys\./.test(seen(g)) && !!g.recipe.notes?.includes("Powys has springs, which I counted by mistake."),
      JSON.stringify(g?.recipe.notes),
    );
  }

  /* titles that the map can't bear out */
  const kept = (id: string) => title(got.get(id)!);
  is("a false most gives way", !/^Orkney/.test(kept("scotland")), kept("scotland"));
  is(
    "a title about change over years gives way to one about the year that is drawn",
    !/fastest/.test(kept("ni")) && /2023/.test(seen(got.get("ni")!)),
    kept("ni"),
  );
  const dots = [
      ["Pond", "Latitude", "Longitude", "Newts"],
      ["Ash", 52.1, -1.21, 4],
      ["Birch", 52.13, -1.25, 9],
      ["Cedar", 52.16, -1.2, 2],
      ["Dell", 52.12, -1.14, 7],
      ["Elm", 52.17, -1.17, 5],
    ],
    ponds = await material("ponds.csv", dots, "# Newts\n\nI counted newts in five ponds."),
    told = (t: string) => ({ title: t, strong: [], rowIs: "pond", rowsAre: "ponds" }),
    newts = (t: string) => {
      const g = drawn("places", ponds, told(t));
      return g ? title(g) : "";
    };
  is(
    "a river that isn't on the map can't be in the title",
    !/river/.test(newts("Newts keep to ponds near the river")),
    newts("Newts keep to ponds near the river"),
  );
  is("nor a wrong most", !/^Ash/.test(newts("Ash has the most newts")), newts("Ash has the most newts"));
  is("a right one stands", newts("Birch has the most newts, 9") === "Birch has the most newts, 9", newts("Birch has the most newts, 9"));
  is("nor the wrong half", !/north/.test(newts("There are more newts in the north")), newts("There are more newts in the north"));

  /* tables that are no map */
  for (const [n, rows] of Object.entries({
    names: [
      ["Name", "Score"],
      ["Chad", 4],
      ["Georgia", 7],
      ["Jordan", 5],
      ["Priya", 9],
      ["Tom", 6],
      ["Sam", 3],
    ],
    maths: [
      ["x", "y", "z"],
      [1, 2, 3],
      [2, 4, 5],
      [3, 5, 9],
      [4, 9, 2],
      [5, 1, 7],
    ],
    codes: [
      ["Sample", "Yield"],
      ["A1", 4],
      ["B2", 6],
      ["C3", 5],
      ["D4", 9],
      ["E5", 2],
    ],
    lab: [
      ["Position x (mm)", "Position y (mm)", "Hardness"],
      [10, 20, 300],
      [20, 20, 310],
      [30, 20, 290],
      [40, 20, 305],
    ],
  }) as [string, (string | number)[][]][]) {
    const m = await material(`${n}.csv`, rows, "# A test\n\nI measured these.");
    is(
      `${n}: no map is offered`,
      !m.tables.flatMap((t) => places.offers(t, m)).length,
      m.tables
        .flatMap((t) => places.offers(t, m))
        .map((o) => o.says)
        .join("; "),
    );
  }
});
