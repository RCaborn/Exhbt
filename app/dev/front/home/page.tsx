import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CloudMarks } from "@/components/front/home/Clouds";
import { Looks } from "@/components/front/home/Looks";
import { NameBlock } from "@/components/front/home/NameBlock";
import { Said } from "@/components/front/home/Said";
import "@/components/front/front.css";

export const metadata: Metadata = { title: "Home’s own parts", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Home's own parts with the graphs on, or off at ?graphs=off, whatever the server's variable says, for the tests. Not found in production. */
export default async function HomeParts({ searchParams }: { searchParams: Promise<{ graphs?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const graphs = (await searchParams).graphs !== "off";
  return (
    <div className="front">
      <main id="main" tabIndex={-1} className="front-main">
        <h1 className="sr-only">Home’s own parts</h1>
        <Said graphs={graphs} />
        {graphs && <CloudMarks galaxies />}
        <Looks graphs={graphs} />
        <NameBlock title={["Put your", "name on it."]} graphs={graphs} />
      </main>
    </div>
  );
}
