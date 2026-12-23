"use client";

import type { ReactNode } from "react";
import { AIM, AimForm } from "@/app/(app)/portfolio/IntroPicker";
import { aimNow } from "@/lib/aim";
import { AIM_PATH } from "../paths";
import { usePortfolioApi, usePortfolioData, usePortfolioState } from "../runtime";
import { Sheet } from "../ui/Sheet";

/**
 * The sheet that asks for the job or industry the person wants (decision 0042). The first-run strip opens it when
 * nothing says yet; Suggest an intro asks with the same field in its own popover (tools/PartTools.tsx). It is kept with
 * the portfolio and never shown on it.
 */
export function AimSheet(): ReactNode {
  return (
    <Sheet name="aim" title="What you’re aiming for" purpose="form" width={440}>
      <AimBody />
    </Sheet>
  );
}

function AimBody(): ReactNode {
  const api = usePortfolioApi();
  const data = usePortfolioData();
  const told = usePortfolioState((s) => s.arrangement.aim ?? "");
  const lookingFor = usePortfolioState((s) => s.profile.lookingFor);
  const known = aimNow(data, { told, lookingFor })?.aim ?? "";
  return (
    <div className="pe-sheet-body" data-aim-sheet data-path={AIM_PATH}>
      <AimForm
        value={known}
        canClear={told !== ""}
        action={AIM.save}
        autoFocus
        onSubmit={(aim) => {
          // The job their page or roadmap already gives is not something they told us here.
          if (aim !== known) api.setAt(AIM_PATH, aim);
          api.close();
          api.say(aim ? `Your intro lines will be for ${aim}.` : "The job or industry is taken out.");
        }}
      />
    </div>
  );
}
