import { Button } from "@/components/ui/Button";

/**
 * The wash bar that says a demo page is fictional, with "Get your own", which starts a portfolio: /portfolio asks a
 * signed-out visitor to log in or sign up and brings them back to it (brief 6c). Same bar as components/home/DemoNote.tsx,
 * which the Home job owns and which still points at the pricing page; the demo pages use this one.
 */
export function DemoBar({ children }: { children: React.ReactNode }) {
  return (
    <div data-demo-note className="border-b border-line bg-wash">
      <div className="mx-auto flex max-w-[72rem] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-8">
        <p className="max-w-[44rem] text-[0.95rem]">{children}</p>
        <Button href="/portfolio" size="sm" variant="ink">
          Get your own
        </Button>
      </div>
    </div>
  );
}
