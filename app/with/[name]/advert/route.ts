import type { NextRequest } from "next/server";
import { lead } from "../lead";

export const dynamic = "force-dynamic";

/** An affiliate's link for an advert that says to paste a job's advert, /with/<name>/advert (decision 0065): straight to the builder. */
export const GET = async (req: NextRequest, { params }: { params: Promise<{ name: string }> }) => lead(req, (await params).name, "/roadmap/new");
