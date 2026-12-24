import { Frame } from "@/components/front/Frame";
import { What } from "@/components/front/What";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("what-is-an-exhbt");

// Kept, as today's page is, and made again within a minute of the graphs' or the stories' switch changing.
export const revalidate = 60;

export default function NewWhat() {
  return (
    <Frame at="/what-is-an-exhbt">
      <What />
    </Frame>
  );
}
