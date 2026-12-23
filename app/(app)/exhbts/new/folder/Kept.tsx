"use client";

import { useState, type ReactNode } from "react";

/** Shows what it was first given for as long as the page is up, whatever the server sends later. */
export function Kept({ children }: { children: ReactNode }) {
  return useState(children)[0];
}
