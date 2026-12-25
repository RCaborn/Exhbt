import type { Reading } from "../recast";
import { across } from "./across";
import { blocks } from "./blocks";
import { arms } from "./arms";
import { gain } from "./gain";
import { joined } from "./joined";
import { lengths } from "./lengths";
import { levels } from "./levels";
import { rates } from "./rates";
import { repeats } from "./repeats";
import { running } from "./running";
import { sides } from "./sides";
import { twice } from "./twice";
import { versions } from "./versions";

/** Every other way round a table is read. A new one is one more file and one more line here; the order is the order their offers are made in. */
export const READINGS: readonly Reading[] = [arms, twice, gain, across, levels, joined, sides, running, blocks, lengths, versions, rates, repeats];
