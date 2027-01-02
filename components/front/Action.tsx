import { Button } from "@/components/ui/Button";
import { ACTION, actionHref } from "@/lib/front/action";
import { carry } from "@/lib/with";

/**
 * "Build your exhbt", the one action, going where it goes today (lib/front/action.ts). `size` is lg (48px) or xl (56px).
 * Mint is for one button a screen; the others are "secondary", or "ink" on mint. On Home's strip of glass it is solid as well (decision 0051).
 * `sender` goes along in the address: a landing page's name, or whoever sent them (lib/landings.ts).
 */
export async function BuildButton({ size = "lg", variant = "primary", className, sender = null }: { size?: "lg" | "xl"; variant?: "primary" | "secondary" | "ink"; className?: string; sender?: string | null }) {
  return (
    <Button href={carry(await actionHref(), sender)} size={size} variant={variant} className={className}>
      {ACTION}
    </Button>
  );
}
