import { AFFILIATE_REWARD } from "./entitlements";
import { affiliateLink } from "./affiliates";

/**
 * Words an affiliate can post as they are (decision 0062). Each begins with "Ad" and says what they get, because the rules on
 * advertising ask that of them and of us. What each says of Exhbt is what the site says of it: nothing here may promise more.
 */
export type Post = { where: string; words: string };

export const postsFor = (name: string): Post[] => {
  const link = affiliateLink(name);
  return [
    {
      where: "A post",
      words: `Ad. Exhbt turns your coursework into a page you can send to employers. The skills roadmap and your first project are free. I get ${AFFILIATE_REWARD} if you pay for a year through my link: ${link}`,
    },
    { where: "A story or a caption", words: `Ad. Turn your coursework into a page for employers. I get ${AFFILIATE_REWARD} if you pay for a year. ${link}` },
    {
      where: "A society’s newsletter",
      words: `Ad. Tell Exhbt the job you want and it shows which skills you have and which to build next, for free. Then you can turn a project into a page for employers. Our society gets ${AFFILIATE_REWARD} for each new student who pays for a year through this link: ${link}`,
    },
  ];
};
