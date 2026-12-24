"use client";

import dynamic from "next/dynamic";

/**
 * Brings the new pages' stylesheet to Log in and Sign up only when the new frame is drawn. Imported the plain way it would
 * be linked from both pages with the switch off too, and then nothing would be as it was. It stands beside the form, never
 * round it: a form inside a part that loads later gets other ids in the browser than on the server.
 */
export const AuthStyles = dynamic(() => import("./AuthSheet"));
