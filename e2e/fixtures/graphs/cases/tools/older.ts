/* eslint-disable @typescript-eslint/no-explicit-any -- the engine's own check, which looks inside a finished graph by hand */
import { type AskedPlan, AskedSchema } from "@/lib/graphs/asked";

/** An answer to an older wording of the question, as the newest wording has it. For the tools and the tests alone: the site only ever asks the newest. */
export function newer(old: any): AskedPlan {
  const f = old.file ?? {},
    y = Array.isArray(f.y) ? f.y : f.y ? [f.y] : [];
  return AskedSchema.parse({ result: "", needs: [], also: [], ...old, file: { over: "", times: "", called: [], rowIs: "", ...f, y } });
}
