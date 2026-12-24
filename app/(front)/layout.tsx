import type { Metadata } from "next";
import { SITE_ORIGIN } from "@/lib/seo";
import "@/components/front/front.css";

/**
 * The new Home and public pages (decision 0051). They stand under /new, an address nobody can type: the middleware sends a
 * public address here while the switch is on, or in a browser with a founder's pass (lib/home-switch.ts). This brings the
 * stylesheet, and each page draws its own header and foot (components/front/Frame.tsx), because only the page knows which
 * one it is. Relative addresses in the metadata resolve against www, as the marketing pages' do.
 */
export const metadata: Metadata = { metadataBase: new URL(SITE_ORIGIN) };

export default function FrontLayout({ children }: { children: React.ReactNode }) {
  return children;
}
