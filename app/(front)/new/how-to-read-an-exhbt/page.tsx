import { Frame } from "@/components/front/Frame";
import { How } from "@/components/front/How";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("how-to-read-an-exhbt");

export default function NewHow() {
  return (
    <Frame at="/how-to-read-an-exhbt">
      <How />
    </Frame>
  );
}
