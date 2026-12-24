import { Frame } from "@/components/front/Frame";
import { How } from "@/components/front/How";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("how-to-read-an-exhbt");

// Kept, as today's page is. Its story goes by a switch, so it is made again within a minute of one changing.
export const revalidate = 60;

export default function NewHow() {
  return (
    <Frame at="/how-to-read-an-exhbt">
      <How />
    </Frame>
  );
}
