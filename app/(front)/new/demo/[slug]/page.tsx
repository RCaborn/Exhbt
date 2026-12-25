import type { Metadata } from "next";
import { plainDress } from "@/components/exhbt/project-dress-parts";
import { ExampleProject, type ExampleProps } from "@/components/front/ExampleProject";
import { exampleMetadata } from "@/lib/front/example-project";

export async function generateMetadata({ params }: ExampleProps): Promise<Metadata> {
  return exampleMetadata((await params).slug);
}

/** One project of the example, with today's graphs. While the engine's are on, its page is graph/page.tsx beside this one (newPageAt, lib/home-switch.ts). */
export default function NewDemoProject(props: ExampleProps) {
  return <ExampleProject {...props} dress={plainDress} />;
}
