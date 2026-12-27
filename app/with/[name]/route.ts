import type { NextRequest } from "next/server";
import { lead } from "./lead";

export const dynamic = "force-dynamic";

/** An affiliate's link, /with/<name> (decision 0062): Home. */
export const GET = async (req: NextRequest, { params }: { params: Promise<{ name: string }> }) => lead(req, (await params).name, "/");
