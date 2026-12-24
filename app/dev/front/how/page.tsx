import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Frame } from "@/components/front/Frame";
import { How } from "@/components/front/How";
import "@/components/front/front.css";

export const metadata: Metadata = { title: "How to read an exhbt, with its story", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The page as it is once stories and graphs are on for everyone, whatever the server's variables say, for the tests. Not found in production. */
export default function HowTold() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Frame at="/how-to-read-an-exhbt">
      <How told />
    </Frame>
  );
}
