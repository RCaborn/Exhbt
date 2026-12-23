import { labGate, labMetadata } from "@/components/lab/server";
import { placeOf } from "@/components/lab/themes/place";
import { ThemesLab } from "@/components/lab/themes/ThemesLab";

export const generateMetadata = labMetadata("Themes");

/** The eight new themes to press through, on a home page, a project and a job link. `?theme=`, `?page=` and `?photo=1` open it at one. */
export default async function ThemesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  labGate();
  const q = Object.entries(await searchParams).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []));
  return <ThemesLab start={placeOf(new URLSearchParams(q))} />;
}
