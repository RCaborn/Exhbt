import { Button } from "@/components/ui/Button";

/**
 * The wash bar that says what on a demo page is real and what is made up, with "Start your exhbt", Home's
 * label for the same place: /portfolio asks a signed-out visitor to log in or sign up and brings them back to it (brief 6c).
 */
export function DemoBar({ children }: { children: React.ReactNode }) {
  return (
    <div data-demo-note className="border-b border-line bg-wash">
      <div className="mx-auto flex max-w-[72rem] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-8">
        <p className="max-w-[44rem] text-[0.95rem]">{children}</p>
        <Button href="/portfolio" size="sm" variant="ink">
          Start your exhbt
        </Button>
      </div>
    </div>
  );
}
