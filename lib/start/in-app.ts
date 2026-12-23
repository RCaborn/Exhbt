/**
 * Whether the page is open inside another app, which has a browser of its own. Google refuses to sign anyone in there,
 * and an emailed link opens somewhere else, so a file given there would be lost. New ones appear; this catches the ones
 * students come from, and any that says it is a web view.
 */
const APPS: [RegExp, string][] = [
  [/Instagram/i, "Instagram"],
  [/FBAN|FBAV|FB_IAB/, "Facebook"],
  [/TikTok|musical_ly|BytedanceWebview/i, "TikTok"],
  [/LinkedInApp/, "LinkedIn"],
  [/Snapchat/i, "Snapchat"],
  [/\bLine\//, "LINE"],
  [/MicroMessenger/, "WeChat"],
];

/** The app's name, "another app" for one that doesn't say, or null in an ordinary browser. */
export function inAppBrowser(userAgent: string): string | null {
  const app = APPS.find(([re]) => re.test(userAgent));
  if (app) return app[1];
  // Android's web view says so. On an iPhone every real browser says Safari, Chrome and Firefox included, and a web view doesn't.
  if (/; wv\)/.test(userAgent) || (/\biP(?:hone|ad|od)\b/.test(userAgent) && !/Safari\//.test(userAgent))) return "another app";
  return null;
}
