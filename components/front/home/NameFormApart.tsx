"use client";

import dynamic from "next/dynamic";

/** The name's form in a file of its own, so a page that doesn't show it (the ads page while the start is off) doesn't send it. */
export const NameFormApart = dynamic(() => import("./NameForm").then((m) => m.NameForm));
