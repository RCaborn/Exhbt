import { apart, twoUnits } from "./apart";
import { swing } from "./swing";
import { averaged } from "./columns";
import { run } from "./lines";
import { plane } from "./plane";
import { few, strips } from "./strips";
import { isSided, sided } from "./sided";
import { small } from "./small";
import { ofWhole, shareCells, shares } from "./parts";
import { grouped } from "./rows";
import { calendar, time } from "./run";
import { dotted, spreads } from "./curves";
import { whole, wholeCount, wholeSaid, wholeTable } from "./whole";
import { holdFirst } from "./first";

/** Every kind that came first. Importing this is what puts them in. */
const ALL = {
  apart,
  twoUnits,
  swing,
  averaged,
  run,
  plane,
  few,
  strips,
  isSided,
  sided,
  small,
  ofWhole,
  shareCells,
  shares,
  grouped,
  calendar,
  time,
  dotted,
  spreads,
  whole,
  wholeCount,
  wholeSaid,
  wholeTable,
};
export type First = typeof ALL;
holdFirst(ALL);
