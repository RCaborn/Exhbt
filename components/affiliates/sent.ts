import "server-only";
import { cache } from "react";
import { sentBy } from "@/lib/affiliates-server";

/** Who sent the reader of this page, asked once a page: the line over Home and the one under its button have to agree. */
export const sent = cache(sentBy);
