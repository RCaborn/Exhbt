import { Button } from "@/components/ui/Button";
import { ACTION } from "@/lib/front/action";
import { startWaysIn } from "@/lib/start-everyone-server";

/**
 * The wash bar that says what on a demo page is real and what is made up, with the site's one action: the start, while its
 * ways in are open. Until then it is "Start your exhbt" and /portfolio, which asks a signed-out visitor to log in or sign
 * up and brings them back to it (brief 6c).
 */
export async function DemoBar({ children }: { children: React.ReactNode }) {
  const start = await startWaysIn();
  return (
    <div data-demo-note className="border-b border-line bg-wash">
      <div className="mx-auto flex max-w-[72rem] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-8">
        <p className="max-w-[44rem] text-[0.95rem]">{children}</p>
        <Button href={start ? "/build" : "/portfolio"} size="sm" variant="ink">
          {start ? ACTION : "Start your exhbt"}
        </Button>
      </div>
    </div>
  );
}
