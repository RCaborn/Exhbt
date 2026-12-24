import { Button } from "@/components/ui/Button";
import { ACTION, actionHref } from "@/lib/front/action";

/**
 * "Build your exhbt", the one action, going where it goes today (lib/front/action.ts). `size` is lg (48px) or xl (56px).
 * Mint is for one button a screen; the others are "secondary", or "ink" on mint. On Home's strip of glass it is solid as well (decision 0051).
 */
export async function BuildButton({ size = "lg", variant = "primary", className }: { size?: "lg" | "xl"; variant?: "primary" | "secondary" | "ink"; className?: string }) {
  return (
    <Button href={await actionHref()} size={size} variant={variant} className={className}>
      {ACTION}
    </Button>
  );
}
