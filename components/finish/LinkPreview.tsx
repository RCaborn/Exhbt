/* eslint-disable @next/next/no-img-element -- the picture is drawn on request by a route (preview.png); next/image would only proxy it. */
import { Text } from "@astryxdesign/core/Text";
import type { FinishPreview } from "./words";

/**
 * A link as it shows once pasted into LinkedIn, WhatsApp or an email: the link's preview picture (the real one,
 * the exhbt's preview.png), then the page's title, its description and its host, which is what those apps print
 * under it. Drawn plain, in no app's colours or marks. It lies flat: a hairline, no shadow.
 */
export function LinkPreview({ preview }: { preview: FinishPreview }) {
  return (
    <figure data-finish-preview className="m-0 overflow-hidden rounded-[var(--radius-element)] border border-line bg-surface">
      <img src={preview.src} alt={preview.alt} width={1200} height={630} className="block aspect-[1200/630] h-auto w-full bg-ink" />
      <figcaption className="flex min-w-0 flex-col gap-0.5 border-t border-line p-3">
        <Text as="span" display="block" type="label" maxLines={2}>
          {preview.title}
        </Text>
        {preview.description && (
          <Text as="span" display="block" type="supporting" color="secondary" maxLines={2}>
            {preview.description}
          </Text>
        )}
        <Text as="span" display="block" type="supporting" color="secondary">
          {preview.host}
        </Text>
      </figcaption>
    </figure>
  );
}
