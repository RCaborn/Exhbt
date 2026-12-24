"use client";

import { lazy, type ComponentProps } from "react";
import type { NameForm } from "./NameForm";

const Form = lazy(() => import("./NameForm").then((m) => ({ default: m.NameForm })));

/** The name's form in a file of its own, so a page that doesn't show it (the ads page while the start is off) doesn't send it. */
export function NameFormApart(props: ComponentProps<typeof NameForm>) {
  return <Form {...props} />;
}
