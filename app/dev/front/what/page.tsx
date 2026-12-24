import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Frame } from "@/components/front/Frame";
import { What } from "@/components/front/What";
import "@/components/front/front.css";

export const metadata: Metadata = { title: "What is an exhbt?, with its story", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The page as it is once stories and graphs are on for everyone, whatever the server's variables say, for the tests. Not found in production. */
export default function WhatTold() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Frame at="/what-is-an-exhbt">
      <What told />
    </Frame>
  );
}
