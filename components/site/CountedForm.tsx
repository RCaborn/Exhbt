"use client";

import type { ComponentProps } from "react";
import { countLeaving } from "./count";

/** A plain form that the browser sends by itself. Where it leads to our other host the press is counted, as a link's is, and never what was typed. */
export const CountedForm = (props: ComponentProps<"form"> & { action: string }) => <form {...props} onSubmit={() => countLeaving(props.action)} />;
