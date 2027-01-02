import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { affiliatesSwitch } from "@/lib/affiliates-switch-server";
import { trialSwitch } from "@/lib/trial-switch-server";
import { PRIVACY as TRIAL_PRIVACY, TERMS as TRIAL_TERMS } from "@/lib/trial-words";
import { linesSwitch } from "@/lib/lines-switch-server";
import { CONTACT_EMAIL, sellerSaid } from "@/lib/business";
import { CHANGE_OF_MIND_DAYS, LEGAL_UPDATED, legalUpdatedLabel, type LegalKey } from "@/lib/legal";
import { APP_HOST, MARKETING_HOST } from "@/lib/hosts";
import { marketingMetadata } from "@/lib/seo";
import { KEEP_MS } from "@/lib/start/keep";
import { folderSwitch, type FolderSwitch } from "@/lib/folder-switch";
import { refreshSwitch, tilesSwitch } from "@/lib/pages-switch-server";
import { REMIND, REMIND_EARLY } from "@/lib/plan-facts";
import { startForEveryone } from "@/lib/start-everyone-server";
import { BILLING_PERIODS, PLAN_NAMES, AFFILIATE_REWARD, billedLine, priceEach } from "@/lib/entitlements";

const PAID = `${PLAN_NAMES.premium} and ${PLAN_NAMES.max}`;
/** The paid plans billed once a year, by name: each renewal of one has its own days to change your mind. */
const YEARLY = (Object.keys(BILLING_PERIODS) as (keyof typeof BILLING_PERIODS)[])
  .filter((p) => BILLING_PERIODS[p] === "year")
  .map((p) => PLAN_NAMES[p]);

/** The address these pages give for questions, rights, refunds and reports (CONTACT_EMAIL, lib/business.ts). */
const Email = () => (
  <a className="link" href={`mailto:${CONTACT_EMAIL}`}>
    {CONTACT_EMAIL}
  </a>
);

type Doc = { title: string; updated: string; body: React.ReactNode };

/** How long the start keeps somebody's answers in their browser (lib/start/keep.ts), in days. */
const KEPT_DAYS = KEEP_MS / 86_400_000;

/** When we keep a hash of the connection's address. One string, so the page is the same to the byte as it was while the start is off. */
const hashedWhen = (start: boolean) =>
  `A record of what the service does, linked to your account: events such as \u201croadmap completed\u201d, and for each AI request the step, model, tokens used and cost, but not the text. When you log in, create an account, set a password, ask for a sign-in or reset email, make a roadmap${start ? ", check or claim a link, draft a project" : ""} or send a file for the AI to read, we also keep a one-way hash of your IP address, to limit abuse. For log-ins, new accounts and those emails we also keep a one-way hash of it combined with the email address or username typed. We clear these hashes after about 48 hours. We do not use advertising or tracking cookies.`;

/**
 * `start`: the start at /build is open (lib/start-switch.ts), so the pages also say what it collects and keeps (decision 0045).
 * `folder`: the folder import's switch (lib/folder/switch.ts, decision 0048). Not off, the privacy page says what it reads, sends
 * and keeps; "on", when every AI draft follows the new rules, it also says that every number waits to be checked.
 * `refresh`: "Refresh your page" is on for everyone (decision 0055), so the cookie page names its cookie.
 * `affiliates`: they are on for everyone (decision 0062), so the privacy page says what a link keeps. It sets no cookie.
 */
const docsFor = (start: boolean, folder: FolderSwitch, tiles: boolean, refresh: boolean, affiliates: boolean, lines: boolean, trial: boolean): Record<LegalKey, Doc> => ({
  privacy: {
    title: "Privacy policy",
    updated: legalUpdatedLabel("privacy", start),
    body: (
      <>
        <p>
          Exhbt (&ldquo;we&rdquo;) is the controller of the personal data described here. Contact: <Email />.
        </p>

        <h2>What we collect</h2>
        <ul>
          <li>Your email address, and a password you choose, to create your account and sign you in. Supabase Auth stores the password in a form that cannot be read back. We also email you sign-in and password-reset links when you ask for them. If you choose Google, we receive the name and email on that Google account. We never see the Google password. Giving your email to see a roadmap&rsquo;s project ideas creates an account for that address straight away, and the link in your roadmap email logs you in to it.</li>
          <li>Your name, and your LinkedIn profile address if you give it.</li>
          <li>
            If you tick &ldquo;Email me about new features&rdquo;: that choice and when we recorded it. We may then email
            you about new features. The unsubscribe link in your roadmap email, or in any of those emails, turns it off.
          </li>
          <li>
            The text of your CV and what you type into the roadmap form: the job you want, its advert if you paste one,
            your education and your skills. Your browser reads a CV file itself. If it can&rsquo;t (a scan or a photo) and you choose to send
            it, Anthropic reads the file to turn it into text. We keep the text, not the file. Until
            your roadmap is made, what you typed is also kept in the browser tab you typed it in.
          </li>
          <li>Your roadmaps, and the project ideas you save from them. A saved idea is a copy that stays on your list.</li>
          <li>
            Your exhbt (the page that shows your projects), if you set one up: a username, headline, short bio, profile photo, where you&rsquo;re based,
            what you&rsquo;re looking for, links to your GitHub and website, a contact email if you add one, what you
            write about your education, tools and experience, a quote and the name and role of the person who said it,
            the look and layout you choose, the projects you write up, and the job or industry you want, if you tell us,
            which only you see on Exhbt and no visitor is shown.
          </li>
          {start && (
            <li>
              If you start by building your exhbt: your name, the job or industry you want, what you study and where, the
              link you choose, and the files you add. Visitors never see the job or industry. We use it to choose what
              your intro leads with. Before you make an account, your answers and files stay in your browser. We receive
              the link names you check, and a count of each step you were shown. On {PLAN_NAMES.free} we keep the link you
              choose. Nobody else can take it, and no page shows at it until you put your exhbt online.
            </li>
          )}
          <li>The files you upload for a project, the text read from them, and everything you write in the editor.</li>
          <li>
            If you invite teammates: their email addresses and the roles you give them. If you are invited: your email
            address on the invite, and your name, photo and role once you accept.
          </li>
          <li>
            If you make a link for a job ({PLAN_NAMES.max}): the company, the role, the job description or link you
            gave, the projects we picked and your note to the employer.
          </li>
          <li>
            If you pay for a plan: which plan, its status and renewal date, and Stripe&rsquo;s reference for you and
            your subscription. Not your card details. When you tick the box to start a plan straight away and choose
            it, we keep a record that you asked, with the plan, the price shown, the dates of the terms and of the details
            you read, and Stripe&rsquo;s reference for the payment page. We also keep a
            record of each email we send you about your plan: which one, the day it is about and when it went.
            If you move from {PLAN_NAMES.premium} to {PLAN_NAMES.max}, these records also say what came off the price and Stripe&rsquo;s
            reference for the plan it was for.
          </li>
          {trial && <li>{TRIAL_PRIVACY}</li>}
          {affiliates && (
            <>
              <li>
                If you came by an affiliate&rsquo;s link, or type a name in Billing: who sent you, kept with your account.
                If you pay for a first year, we also keep the day, the plan, what you paid and Stripe&rsquo;s customer
                number for you, so that we can pay them {AFFILIATE_REWARD} and see if you got your money back. They see how
                many students made an account, paid and got their money back, and in which week each one paid, never who.
              </li>
              <li>
                If you become an affiliate: the name in your link, the day you joined, the terms you agreed to, how many
                times your link was opened and an exhbt or a roadmap started from it, and what we have paid you. Anybody who opens
                your link sees the name in it. We ask by email which account to pay, and don&rsquo;t keep your bank details on Exhbt.
              </li>
            </>
          )}
          <li>{hashedWhen(start)}</li>
          <li>
            Page-view counts: when a page loads we count one view, with the page address (no search
            terms or personal links), which of our pages you came from, the site that sent you and the name in the
            link you pressed, if we gave it one. {start && <>Each step of starting an exhbt is counted as a page, by
            the step&rsquo;s name and never with your answers. </>}A press that takes you between {MARKETING_HOST} and{" "}
            {APP_HOST} is counted too, with those two pages. We keep the hour and not the minute. We set no cookie, store no
            IP address or browser details, and do not tie a view to your account. If you&rsquo;re logged in, your log-in
            cookie lets us leave out the Exhbt team&rsquo;s own views, and nothing of it is kept with the count. We also
            count how many new accounts came from each of our landing pages, without who. We skip
            both if your browser sends Do Not Track or Global Privacy Control.
          </li>
          <li>If you join the waitlist or write to us as a university: your email and what you tell us.</li>
        </ul>

        <h2>Public exhbts</h2>
        <p>
          On {PAID} you can publish projects to your own exhbt at{" "}
          <span className="font-mono text-[0.9em]">username.exhbt.co.uk</span>. Anyone with the link can see your
          name, headline, bio and profile photo; where you&rsquo;re based and what you&rsquo;re looking for, if you
          gave them; your LinkedIn link if you chose to show it; your GitHub and website links and contact email, if
          you gave them; what you wrote about your education, tools and experience; any quote, with the name and role
          you gave for it; and the projects you have published, including their images and any evidence file you
          attached. If you quote someone, ask them first, because their name shows with their words. Drafts and
          unpublished edits are never shown. Free accounts don&rsquo;t have a public page.
        </p>
        <p>
          Your look and layout (colours, fonts, the order of sections, any extra sections you add) are saved with your
          profile and shown to visitors as you set them. If you change your username, the old address redirects to the
          new one for 30 days, then stops working.
        </p>
        <p>
          Search engines can list your exhbt unless you turn on &ldquo;Hide from search&rdquo;, under Share; we then
          ask them not to index it. That can&rsquo;t pull back copies others have already
          made.
        </p>
        <p>
          To take a project down, open it and choose Unpublish. It leaves your exhbt straight away. A file link
          someone opened just before can keep working for up to an hour.
        </p>
        <p>
          If you move to a smaller plan we delete nothing. Your exhbt shows as many published projects as the new plan
          allows, and the saved look falls back to the default until you upgrade again.
        </p>
        <h2>Protect the real numbers</h2>
        <p>
          A graph can hide its real figures. Turn on &ldquo;Protect the real numbers&rdquo; and the page shows a change
          or an index instead. When you publish, we store only that index for the live page. The figures you typed stay
          in your own working copy and are never published.
        </p>

        <h2>Project files</h2>
        <p>
          Uploaded files sit in private storage with Supabase. They have no public address: when your exhbt shows an
          image or an evidence file, we make a link that expires after an hour. We keep your project material, the
          text we draft from and the AI version of your write-up with the project they belong to. When you delete a
          project we delete those and any image or work file it uses, unless another of your projects or your
          profile photo uses
          the same file. When you delete your account we delete every file you have stored.
        </p>
        {folder !== "off" && (
          <>
            <p>
              If you start from a folder, your browser sorts its files on your device. To do that it reads their names,
              dates and authors and the start of most of them. None of that is sent to us. Files whose names look
              private aren&rsquo;t opened.
            </p>
            <p>
              When you press Draft, the projects you ticked are sent one at a time. For each one we get the names and
              words of the newest version of its files: reports, essays, slides, notes, code, and notebooks with their
              short printed results. From a data file we get its column headings and how many rows it has, never the
              rows. Your browser takes out email addresses, UK mobile numbers, student numbers and lines that look like
              passwords or keys. It can miss some, and people&rsquo;s names stay in. The words go to Anthropic, with
              small images from the newest report: its pages that have pictures, or the pictures inside a Word or
              PowerPoint file.
            </p>
            <p>
              We keep those words, and a copy of each newest report, essay or set of slides, with the project until you
              delete it. Copies are compared with other people&rsquo;s files as described under &ldquo;Teammates and
              shared files&rdquo;. If a draft fails we keep a record that it failed and nothing from your files. Only
              add work you&rsquo;re allowed to share.
            </p>
          </>
        )}

        <h2>Teammates and shared files</h2>
        <p>
          When you invite a teammate, we email the address you give. The email names you, the project title and the
          role you chose, and has a link that works for 14 days. If they accept, their name, photo and role show on the
          project once it&rsquo;s
          published, and they can leave at any time. We also email you when someone asks to join
          your project, and email someone when you add them. A teammate who makes their own version of the project gets
          their own copy of the files you uploaded for it. Nothing you wrote is copied.
        </p>
        <p>
          When you upload a file, we work out its fingerprint (a SHA-256 hash) and compare it with the fingerprints of
          files on other people&rsquo;s projects, to spot shared project files and help teammates find each other. Only
          identical files match. If one does, we ask whether you worked on that project together, without telling you
          whose write-up it is. If you ask to join, we show its owner your name, email address and the role you give so
          they can say yes or no. A match is never shown publicly. We keep a record of each match and how it was
          answered, and Exhbt staff may review those records.
        </p>

        <h2>AI</h2>
        <p>We use Anthropic&rsquo;s Claude Haiku model for:</p>
        <ul>
          <li>writing your roadmap from the job, its advert if you paste one, your CV text and what you told us, and suggesting project ideas;</li>
          <li>reading a CV scan or photo, only if you choose to send it;</li>
          <li>transcribing a scan or photo of project material, only if you choose to send it;</li>
          <li>drafting a project&rsquo;s write-up from your project material, and rewriting a block when you ask;</li>
          {lines && (
            <li>
              writing short lines to paste into your CV or an employer&rsquo;s form (see &ldquo;Job links&rdquo;): the company, the role, the
              job description, and every project you have published, with the words of the files and notes each was drafted from, are sent;
            </li>
          )}
          <li>
            suggesting an intro for your exhbt when you ask: your name, headline and where you&rsquo;re based, the
            job or industry you want (what you told us when you built your exhbt, or else the job in your newest
            roadmap, or else what you&rsquo;re looking for), your newest roadmap&rsquo;s other answers (where you are
            now, your education and skills), the start of your CV text, and the titles, context lines, one-sentence
            summaries and skills of the projects you have written up are sent;
          </li>
          <li>
            choosing a figure for a project: when you draft one, small images from your files are sent to pick the one
            that best shows your result. They are images of the pages of a PDF that have charts, diagrams or pictures
            on them (from the first 30); the pictures inside a Word or PowerPoint file, leaving out logos and tiny
            ones; and pictures (PNG or JPEG) you upload with your work, if you choose to send them to be read. Each
            image goes with a short label: the file&rsquo;s name and the page for a PDF, and &ldquo;File 1, picture
            2&rdquo; for a picture from a Word or PowerPoint file or one you uploaded. What comes back is
            which image, where the figure is on it, and a short description and caption. If your browser can&rsquo;t
            read any text in a PDF, as with most scans, its page images are sent only if you choose to send it to be
            read. A scan that already has text in it is treated like any other PDF: each of its pages is a picture, so
            its page images are sent when you draft. We keep the figure cut out of the page or picture, not the images
            we sent. A chart drawn inside Word or PowerPoint is not a picture, so nothing is sent for it.
          </li>
        </ul>
        <p>
          The model is told to use only facts you supplied.{" "}
          {folder === "on" ? (
            <>
              We then look in your material for every number it writes in digits. We show you where each one came from,
              or say we couldn&rsquo;t find it, and you check every one before you publish.
            </>
          ) : (
            <>
              We then check every number in a draft against your material and flag any we can&rsquo;t find, so you can
              check or remove it before you publish.
            </>
          )}{" "}
          A draft is a suggestion; you decide what is published. Anthropic receives only what a request needs, and its API terms say it
          doesn&rsquo;t use API inputs to train its models.
        </p>

        <h2>Job links ({PLAN_NAMES.max})</h2>
        <p>
          When you make one, you paste a
          job description or a link to it. If you give a link, our server reads that web page. We send the
          company, the role, the job description and, for each of your published projects,{" "}
          {tiles ? (
            <>
              its title, context line, skills, steps and findings to Anthropic. It picks the best fits, the words in
              the description that each one answers and the step that shows them, and one thing the description asks for
              that none of them shows. It also writes a short reason for each and a draft note to the employer. We keep
              its answer, the description and the link with the job link. The words it picked can show on the page the
              employer opens.
            </>
          ) : (
            <>
              its title, context line, skills and findings to Anthropic, which picks the best fits and writes a short
              reason for each and a draft note to the employer. We keep the description and link with the job link so
              you can see what it was made from.
            </>
          )}{" "}
          {lines && (
            <>
              When you open a job link that isn&rsquo;t live and has no lines yet, and again when you ask, we send Anthropic the company, the role, the
              description, the words of every project you have published, and the words of the files and notes each was drafted from. It writes short
              lines from them that answer the description. If a graph in a project protects its real numbers, we send only the words on that
              project&rsquo;s page. We first take email addresses, UK phone numbers, student numbers that are labelled as one, and lines that look
              like passwords or keys out of your files and notes. We can miss some, and people&rsquo;s names stay in. Only you
              see the lines. We keep them, with your changes, until you delete the link or your account, and we keep a record of
              each time some were written.{" "}
            </>
          )}
          A visit to the link
          adds one to a view count. When somebody opens a job link, we keep the time, so that the person who sent it can
          see it was opened. We keep nothing about who opened it: no name, no address and no cookie. If you&rsquo;re
          logged in we use that to leave out your own openings. We also keep the days you press &ldquo;Copy
          link&rdquo;{lines && " or copy your lines with the link"}. We keep the times for a year, and delete them when the link is deleted. We skip an opening if the
          browser sends Do Not Track or Global Privacy Control. Search engines are told not to list job links.
        </p>

        <h2>Why, and on what lawful basis</h2>
        <p>
          We process this data to provide the service you asked for (contract). We use usage records, the IP address
          hashes and the page-view counts to run, secure and improve Exhbt, and the times a job link was opened to show
          them to the person who sent it (legitimate interests).{affiliates && <> We keep who sent you, and the record of a
          sale, to pay the affiliate the right amount and to keep our accounts (legitimate interests and the law on
          business records).</>} We email you about new features only if you ticked the box for it (consent). Exhbt staff can view account-level usage data,
          such as accounts, roadmaps and AI usage, to run the service. If your university licenses Exhbt, it sees
          counts of activity, never the content of your CV or projects.
        </p>

        <h2>Who processes it for us</h2>
        <ul>
          <li>
            Supabase: database, sign-in and file storage. The database and the files are stored in the European Union
            (Paris, France). Pictures and files on an exhbt load in the visitor&rsquo;s browser straight from
            Supabase&rsquo;s storage.
          </li>
          <li>Google, if you choose it to sign in: the name and email on that account. Supabase handles the sign-in.</li>
          <li>
            Cloudflare: hosting and delivery of the website; an automatic check that keeps bots off it, which may set a
            security cookie (see the <Link href="/legal/cookies" className="link">cookie policy</Link>); and Web Analytics,
            which sets no cookies.
          </li>
          <li>Anthropic: the AI steps above.</li>
          <li>Resend: sending sign-in, confirmation and password-reset emails, roadmap emails, teammate invites, one email confirming each new paid plan, emails before and on the day a plan renews and when it ends, and one email when your first project goes live on your exhbt, with a link to the project.</li>
          <li>
            Stripe, when you buy a paid plan: payments. You pay on Stripe&rsquo;s own page, so your card details go
            straight to Stripe and never reach us.
          </li>
        </ul>
        <p>
          Data moves between the UK and the EU under the UK&rsquo;s adequacy regulations for the EU. Anthropic,
          Cloudflare, Resend and Stripe may also process data outside the UK and EU, under safeguards such as standard
          contractual clauses.
        </p>

        <h2>How long we keep it</h2>
        <p>
          Until you delete it or your account, apart from the IP address hashes, which we clear after about 48 hours, and
          the times a job link was opened or copied, which we clear after a year.
          We plan to delete project source material automatically 30 days after upload, but that isn&rsquo;t built
          yet: for now it stays with its project until you delete the project or your account.
        </p>
        <p>
          If you pay for a plan, deleting your account cancels the plan with Stripe first, so it won&rsquo;t renew. If
          Stripe can&rsquo;t cancel it, we delete nothing and the Account page tells you what to do. Otherwise,
          deleting your account from the Account page removes your profile, exhbt, projects, roadmaps, teammate records, saved
          ideas, job links and the times they were opened or copied, subscription {trial && "and trial "}records and every stored file from our live systems straight away. Copies in
          Supabase backups age out afterwards. The usage events recorded under your account stay for our counts,
          without the link to it and without any IP address hash or any reference to a project, file, roadmap,
          payment page or Stripe subscription. AI usage logs stay, with the link to your account removed. {affiliates && <>If an
          affiliate sent you and you paid, we keep the sale after your account has gone: the day, the plan, the amount,
          Stripe&rsquo;s customer number and who we paid, with no name or email of yours. If you were the affiliate, what
          we paid stays on record without your name. </>}Stripe keeps its own
          payment records as the law requires.
        </p>

        <h2>Your rights</h2>
        <p>
          You can download your account data or delete your account yourself from the Account page. The download is a
          JSON file, a machine-readable format, so you can also use it to move your data to another service. It
          includes your profile and exhbt, your roadmaps and their project ideas, every project, file details (not
          the files), job links, plans, saved ideas, team records and invites, your side of any file match or
          referral, and your usage history: what you did while logged in, with dates, and each AI step run for your
          account. It also has the times your job links were opened or copied. To get a copy of anything else we hold about you, or to have your data corrected, deleted or its
          use restricted, email <Email />. You don&rsquo;t need an account to ask.
        </p>
        <p>
          You can object at any time to what we do for our legitimate interests: the usage records, IP address
          hashes, page-view counts{affiliates ? ", who sent you" : ""} and times a job link was opened, all above. Email us to object.
        </p>
        <p>
          If you ticked &ldquo;Email me about new features&rdquo;, you can withdraw that consent at any time with the
          unsubscribe link, or by emailing us.
        </p>
        <p>
          To complain about how we handle your data, email us. You can also complain to the Information Commission
          (ico.org.uk), which was called the Information Commissioner&rsquo;s Office (ICO) until 30 September 2026.
        </p>
      </>
    ),
  },
  terms: {
    title: "Terms of use",
    updated: legalUpdatedLabel("terms"),
    body: (
      <>
        <p>
          These terms cover your use of Exhbt. In them, your exhbt is the page that shows your projects, and a project is one piece of work you write up. How we handle your personal data is in the{" "}
          <Link href="/legal/privacy" className="link">privacy policy</Link>.
        </p>

        <h2>Your content</h2>
        <p>
          You keep ownership of everything you upload and write. You give us a licence to store it, process it to
          provide the service (including sending it to our AI provider when you ask for a draft or a job match
          {lines && ", ask for lines for a job, or open a job link that isn\u2019t live and has no lines yet"}), and
          show published projects to anyone with the link. The licence ends when you delete the content or your account,
          apart from copies in backups that age out. You can delete your account at any time from the Account page; if
          you pay for a plan, that cancels the plan first, so it won&rsquo;t renew.
        </p>

        <h2>Accuracy and AI drafts</h2>
        <p>
          Before publishing a project you confirm it is accurate and your own work. AI drafts are suggestions: the AI is
          told to use only what you supplied, and it can still get things wrong. You are responsible for checking them,
          and for every number and claim you publish. We may remove projects that we believe are copied or misleading.
        </p>

        <h2>Confidential information</h2>
        <p>
          Don&rsquo;t publish anything an employer, client or university gave you in confidence: internal figures,
          client names, unreleased work. If a project used confidential data, describe the method and leave the numbers
          out, or get permission first. &ldquo;Protect the real numbers&rdquo; on a graph helps, but you are still
          responsible for what you publish. We may remove a project that appears to break this.
        </p>

        <h2>Teammates and shared files</h2>
        <p>
          If you invite someone, or add files that others worked on, you must have the right to share them with the
          people you add. You are responsible for who you invite and for the files you add to a project. A teammate who
          makes their own version of your project gets
          copies of the files you uploaded for it, so only upload what they may
          see. A teammate can leave a project at any time.
        </p>

        <h2>Paid plans</h2>
        <p>
          {PLAN_NAMES.premium} costs {priceEach("premium")} and {PLAN_NAMES.max} costs {priceEach("max")}.{" "}
          {billedLine()}, through Stripe. Each renews automatically until you cancel. From the Billing page you can move from {PLAN_NAMES.premium} to{" "}
          {PLAN_NAMES.max} or change your card. If a renewal payment fails, you keep your plan while Stripe tries your card again. We can&rsquo;t change
          your price, or how often you pay, while your plan goes on. You buy a plan from {sellerSaid()}
        </p>
        <p>
          Before you pay, we show you what the plan costs, how it renews and how to end it, and we email you the same when it
          starts. Before each renewal we email you twice: {REMIND_EARLY.to} to {REMIND_EARLY.from} days before it, and {REMIND.to} to{" "}
          {REMIND.from} days before it. On the day it renews we email you to say that you can still change your mind, and when you
          end a plan we email you straight away to say which day it stops.
        </p>
        <p>
          When you move from {PLAN_NAMES.premium} to {PLAN_NAMES.max}, what&rsquo;s left of the year you&rsquo;ve paid for comes off the price of {PLAN_NAMES.max}, counted in whole days.{" "}
          {PLAN_NAMES.premium} stops when your payment goes through, and a new year starts on the day you pay. To go from {PLAN_NAMES.max} to {PLAN_NAMES.premium}, end {PLAN_NAMES.max}{" "}
          and choose {PLAN_NAMES.premium} once it has stopped.
        </p>
        {trial && <p id="free-trial">{TRIAL_TERMS}</p>}
        <p>
          If you move to a smaller plan, or your plan ends, nothing is deleted. Your exhbt shows as many published
          projects as the new plan allows, in your order, the saved look falls back to the default, and on Free your
          exhbt is no longer public. Upgrade again and the rest come back.
        </p>

        <h2 id="cancelling">Cancelling and refunds</h2>
        <p>
          You can cancel a plan at any time from the Billing page, or by emailing <Email />. You don&rsquo;t have to give notice or a
          reason. It stays on until the end of the period you&rsquo;ve paid for, and then your account goes back to {PLAN_NAMES.free}.
        </p>
        <p>
          Your plan starts as soon as you pay, because you ask us to start it straight away when you buy. You can still
          change your mind: tell us within {CHANGE_OF_MIND_DAYS} days of the first payment for a plan and we refund what
          you paid in full, keeping nothing back for the days you&rsquo;ve used. If you moved from {PLAN_NAMES.premium} to{" "}
          {PLAN_NAMES.max}, we also send back what came off the price for {PLAN_NAMES.premium}.
          {YEARLY.length > 0 && (
            <>
              {" "}The same goes when {YEARLY.join(" or ")} renews each year: tell us within {CHANGE_OF_MIND_DAYS} days
              of the renewal and we refund the renewal in full.
            </>
          )}{" "}
          The {CHANGE_OF_MIND_DAYS} days run to the end of the {CHANGE_OF_MIND_DAYS}th day after you pay, or after the day it renews. The
          money goes back the way you paid, within {CHANGE_OF_MIND_DAYS} days of your message.
        </p>
        <p>
          There&rsquo;s no refund button in the app, so email <Email /> to tell us; any message that says clearly
          you&rsquo;ve changed your mind will do. Apart from these refunds, we don&rsquo;t refund part of a period that
          has already started, unless the law gives you a refund.
        </p>

        <h2>Acceptable use</h2>
        <p>
          Don&rsquo;t upload anything you don&rsquo;t have the right to share, other people&rsquo;s personal data
          beyond what your project needs, or malicious files. Don&rsquo;t pass off other people&rsquo;s work as yours,
          or try to get round plan limits or reach other people&rsquo;s accounts.
        </p>

        <h2 id="report">Reporting a page</h2>
        <p>
          Anyone can report a published project, exhbt or job link, with or without an account. Email <Email /> with
          the page&rsquo;s address and what is wrong with it: for example, that it copies your work, shows confidential
          information, says something untrue about you or breaks the law. We may hide a page while we look into a
          report.
        </p>

        <h2>Contact</h2>
        <p>
          Questions about these terms: <Email />.
        </p>
      </>
    ),
  },
  cookies: {
    title: "Cookie policy",
    updated: legalUpdatedLabel("cookies", start),
    body: (
      <>
        <p>
          We only use cookies that are strictly necessary to run the service. These don&rsquo;t need consent, so you
          won&rsquo;t see a cookie banner.
        </p>
        <h2>Cookies we set</h2>
        <ul>
          <li>
            <strong>Sign-in session (sb-&hellip;-auth-token).</strong> Set by Supabase, which runs our sign-in, when you
            log in or open a sign-in link, and kept fresh while you use the app, to keep you signed in. The middle of
            the name is our Supabase project&rsquo;s id, and a long session is split across cookies ending .0, .1 and so
            on. It lasts up to 400 days, and logging out removes it. If you log in with Google, cookies with the same
            start and code-verifier at the end of the name hold a one-time code while Google logs you in. None of these
            is set on the pages of anyone&rsquo;s exhbt.
          </li>
          <li>
            <strong>Roadmap access (exhbt_rm).</strong> Remembers which roadmaps this browser created, so you can come
            back to one before you sign in. It holds a signed list of roadmap ids, not your name or email, and lasts up
            to 90 days.
          </li>
          <li>
            <strong>Hidden steps (exhbt_strip_hidden).</strong> Set only if you hide the steps at the top of the
            exhbt editor, so they stay hidden. Show the guide, in that editor&rsquo;s More menu, clears it. It holds
            your account&rsquo;s id and lasts a year.
          </li>
          <li>
            <strong>New names (exhbt_names_told).</strong> Set only if you close the note in the exhbt editor about our
            new names, so it doesn&rsquo;t come back. It holds your account&rsquo;s id and lasts 90 days.
          </li>
          {refresh && (
            <li>
              <strong>New looks (exhbt_refresh_told).</strong> Set only if you answer when the exhbt editor offers you a
              new look, so we don&rsquo;t offer it again. Using one is an answer. So is Not now, and so is closing the new
              looks with Keep mine, the cross, Escape or your browser&rsquo;s Back. It holds which offer it was and your
              account&rsquo;s id, and lasts a year.
            </li>
          )}
          <li>
            <strong>Editor choice, team only (exhbt-editor-own and exhbt-portfolio-own).</strong> Set only for a
            member of the Exhbt team who is logged in, never for anyone else, to remember which editor they chose.
            Each lasts a year.
          </li>
          <li>
            <strong>New parts, team only (exhbt-try-own).</strong> Set only for a member of the Exhbt team who is
            logged in, never for anyone else, to remember which new parts of the site they are trying. It lasts 30
            days.
          </li>
          <li>
            <strong>New parts, team only (exhbt-try-start).</strong> Set only for a member of the Exhbt team, so this
            browser can open a part of the site we are still testing. It lasts a day.
          </li>
          <li>
            <strong>New parts, team only (exhbt-try-home).</strong> Set only for a member of the Exhbt team, so this
            browser can open the new public pages we are still testing. It lasts a day.
          </li>
          <li>
            <strong>New parts, team only (exhbt-try-planets).</strong> Set only for a member of the Exhbt team, so
            this browser can open Home with a new first screen we are still testing. It lasts a day.
          </li>
        </ul>
        <h2>Cloudflare&rsquo;s security cookie</h2>
        <p>
          <strong>Bot check (cf_clearance).</strong> Cloudflare, which keeps bots off the site, checks browsers
          automatically and may set this cookie as part of that check. It is set for every exhbt.co.uk address,
          the addresses of people&rsquo;s exhbts included, and the page&rsquo;s own scripts can&rsquo;t read it. It lasts up to a year.
          This is a security cookie that Cloudflare sets as part of running the site, so like our own cookies it is
          strictly necessary.
        </p>
        <h2>What your browser stores</h2>
        <p>
          The project editor and the exhbt editor (with its job links) keep a copy of your unsaved changes in your
          browser&rsquo;s local storage until the server has them. The exhbt editor offers its copy back for a day
          only, and only to the account that made it. The project editor also remembers if you hid its guide. Logging
          out, or deleting your account, clears all of this from the browser you used. None of it is used to track
          you.
        </p>
        {start && (
          <p>
            The page where you start your exhbt keeps your answers and the files you chose in this browser for up to{" "}
            {KEPT_DAYS} days, until you finish, clear them or log out. After {KEPT_DAYS} days we remove them the next time
            this browser opens that page. It also keeps a note that somebody is signed in, with no name in it, until you
            log out.
          </p>
        )}
        <p>
          The roadmap form keeps what you type into it, your CV&rsquo;s text included, in this tab only, until your roadmap
          is made, you log out or you close the tab.
        </p>
        <h2>Statistics</h2>
        <p>
          Cloudflare Web Analytics gives us basic visit counts without cookies or fingerprinting your device. Visits to
          a job link are counted as a number, and we can keep the time of one, with no cookie and nothing about who it
          was. If you&rsquo;re logged in, your log-in cookie lets us leave out your own visits. We also count page views
          ourselves: the page, which of our pages you came from, the site that sent you and the name in
          our link if it has one, with no cookie and no IP address stored. If you&rsquo;re logged in, your log-in
          cookie also lets us leave out the Exhbt team&rsquo;s own page views. If we
          ever add optional cookies, they will be off until you turn them on.
        </p>
      </>
    ),
  },
});

const isDoc = (doc: string): doc is LegalKey => Object.hasOwn(LEGAL_UPDATED, doc);

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  if (!isDoc(doc)) return { title: "Page not found" };
  return marketingMetadata(`legal-${doc}` as "legal-privacy" | "legal-terms" | "legal-cookies");
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  if (!isDoc(doc)) notFound();
  const [start, folder, tiles, refresh, affiliates, lines, trial] = await Promise.all([startForEveryone(), folderSwitch(), tilesSwitch(), refreshSwitch(), affiliatesSwitch(), linesSwitch(), trialSwitch()]);
  const d = docsFor(start !== "off", folder, tiles, refresh, affiliates, lines, trial)[doc];
  return (
    <>
      {/* The page's top lies on the hero ground (decision 0034), read from the theme's token. */}
      <div className="[background-image:var(--exhbt-finish-ground)]">
        <div className="mx-auto max-w-[68ch] px-4 pt-14 sm:px-8 lg:pt-20">
          <h1>{d.title}</h1>
          <p className="hint mt-3">Last updated {d.updated}.</p>
        </div>
      </div>
      <div className="mx-auto max-w-[68ch] px-4 sm:px-8">
        <div className="prose-read mt-8">{d.body}</div>
      </div>
    </>
  );
}
