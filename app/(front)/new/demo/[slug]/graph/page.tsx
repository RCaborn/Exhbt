import type { Metadata } from "next";
import { projectDress } from "@/components/exhbt/project-dress";
import { ExampleProject, type ExampleProps } from "@/components/front/ExampleProject";
import { exampleMetadata } from "@/lib/front/example-project";

export async function generateMetadata({ params }: ExampleProps): Promise<Metadata> {
  return exampleMetadata((await params).slug);
}

/** One project of the example while the graph engine is on (frontGraphs), drawn as a person's own is, with the script that lets a hand read its graph. */
export default function NewDemoProjectWithGraphs(props: ExampleProps) {
  return <ExampleProject {...props} dress={projectDress} />;
}
