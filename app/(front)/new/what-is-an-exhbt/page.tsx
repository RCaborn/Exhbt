import { Frame } from "@/components/front/Frame";
import { What } from "@/components/front/What";
import { marketingMetadata } from "@/lib/seo";

export const metadata = marketingMetadata("what-is-an-exhbt");

export default function NewWhat() {
  return (
    <Frame at="/what-is-an-exhbt">
      <What />
    </Frame>
  );
}
