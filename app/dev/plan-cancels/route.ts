import { NextResponse } from "next/server";
import { cancelStandInOn, standInCancelled } from "@/lib/account-delete";
import { isSupabaseConfigured } from "@/lib/store";

/**
 * Development and tests only (EXHBT_STRIPE_CANCEL_TEST=1, no Supabase): the subscriptions that deleting an account has
 * cancelled through the stand-in for Stripe (lib/account-delete.ts), for e2e/account-delete.spec.ts.
 */
export async function GET() {
  if (!cancelStandInOn(isSupabaseConfigured())) return new NextResponse("Not found", { status: 404 });
  return NextResponse.json({ cancelled: standInCancelled() });
}
