"use client";

import { useRouter } from "next/navigation";
import { noteJobLinkCopied } from "@/app/(app)/job-links/actions";
import { CopyLink } from "@/components/ui/CopyLink";

/** Copy link where a student reads whether it was opened (decision 0059). It is kept as the editor's own is, and the page says so at once. */
export function CopyJobLink({ id, href, name }: { id: string; href: string; name: string }) {
  const router = useRouter();
  return (
    <CopyLink
      href={href}
      size="sm"
      name={`Copy the link for ${name}`}
      onCopied={() =>
        void noteJobLinkCopied(id)
          .then(() => router.refresh())
          .catch((e) => console.error("That the link was copied wasn't kept.", e))
      }
    />
  );
}
