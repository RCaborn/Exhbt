"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Whether someone can pay (lib/stripe.ts paymentsOpen), as the app's layout read it for this request, for the parts
 * drawn in the browser that offer a price: UpgradePrompt wherever it is drawn, the step builder's and the page
 * editor's included. The layout (app/(app)/layout.tsx) is the only place that sets it. Outside it (a /dev page) it
 * is open, which is what those parts drew before payments could be closed.
 */
const PaymentsContext = createContext(true);

export function PaymentsOpen({ open, children }: { open: boolean; children: ReactNode }) {
  return <PaymentsContext value={open}>{children}</PaymentsContext>;
}

/** True when someone can pay now; false while payments aren't open, when nothing may offer a price. */
export const usePaymentsOpen = () => useContext(PaymentsContext);
