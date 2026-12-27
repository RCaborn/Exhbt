Status: accepted, and switched off with the rest of affiliates (0062)
Date: 27 Dec 2026

# The affiliate kit: everything an affiliate posts, prints or says, with their link on it

## Decision

`/affiliates/kit` has pictures for one course each, for any student's worries and for the time of year, posts to swipe through, films, sheets to print, slides, texts to paste, scripts to film, a minute for a lecture, answers to what people ask, and a plan for the year and for the first week. It takes the place of the one square picture and the three texts the dashboard had.

Whoever `affiliatesHere()` lets in can see it, logged in or not. Somebody with an open link has it on everything. Everybody else gets the same with `exhbt.co.uk` alone: a stranger, somebody whose link is closed or paused, and everyone while the database has no columns for affiliates. A stranger's is a finished copy (0064), so a whole lecture can open it at once.

## How a picture gets its address

The pictures are made once, with empty room for the address and for a QR code. `lib/kit/pieces.json` says where that room is, in the picture's own units, and how large the letters may be. `letterSize` in `lib/kit/pieces.ts` makes a long address smaller until it fits, and on the strips of the notice, which are 2 cm wide, `written` puts it on two lines before it gets too small to read.

- **On the page** the address is text laid over the picture (`components/affiliates/kit/Picture.tsx`), so a wall of small files serves every affiliate.
- **In a file** it is drawn in, in the reader's own browser (`lib/kit/draw.ts`): the full picture, the address in the page's own font, the code from `lib/qr.ts`, saved as a PNG. Paper becomes a PDF of one A4 sheet (`lib/kit/pdf.ts`, no package). A swipe post can also be saved as one PDF with a page for each picture, because LinkedIn shows that as pages to swipe and six pictures as a collage. The server draws nothing and is told nothing about what was saved.

**Any way of keeping a picture gives them their address on it.** The walls' files have none, so a press, a held finger and a right click on one all open it large, and there the file they would save lies over what stood for it. Printing with a picture open prints that picture alone. Back closes it, on a phone too, and `/affiliates/kit#kit-<id>` opens one.

On a phone Share hands over the file itself, since that is how it reaches the photos or Instagram. A phone allows that only straight after a press, so the file is made as the picture opens.

Without a script the pictures and the words are all there, and the page says that a picture needs one to have a link written on it. A picture never leads to its own file, whose bar is empty: on a slow line somebody presses one before the script has come, and would post it with no address on it. Pressed that early, it opens as the script starts.

## The words

They are in `lib/kit/words.json`. `{link}` is a whole link, for where one can be pressed; `{address}` is the same without `https://`, for a caption where it has to be typed; `{advert}` leads straight to where a job advert is pasted (decision 0065). Every figure another file owns is a name in curly brackets there: `lib/kit/words.ts` has the figures and `lib/kit/texts.ts` fills them in. What stands in [square brackets] is for the poster to fill in. `e2e/affiliates-kit-rules.spec.ts` holds the words to the rules: "Ad" first, what the sender gets said once, never "free" without the price, never a price without the word that it renews, no two texts with the same sentence about the money, no promise of a job.

## What the page weighs

It is drawn afresh for everybody who is logged in, so its weight counts (0064). It once sent 676,000 letters, six times what Home does, because every text went out three or four times: as it is read, as what its button copies, and twice more as data for the browser. Two rules keep it to about a third of that, and `e2e/affiliates-kit.spec.ts` holds them:

- Everything under the first screen is one part that the browser takes over (`components/affiliates/kit/Body.tsx`). It builds the same page from files it keeps, so nothing has to be sent as data but the link and a few figures.
- A closed fold has its words, for a search on the page and for somebody without a script. Its buttons and small pictures come when it is opened, into room that was kept for them.

## Making the pictures again

`lib/kit/pieces.json` and `public/kit/` are written by `npm run kit`, never by hand. `scripts/kit/README.md` says how it works and what a new picture has to keep to.

**When a price changes**, or how many projects Premium holds, how many words a page has or how long somebody can change their mind, the pictures still say the old figure, because it is drawn into them. The rules spec fails and says so. Draw them again and it passes. The words need nothing, and the films name no price.

A new picture needs no other code. Its `set` puts it on the right wall, and its captions are the ones that name its id under `with`. If students call the course something else as well, add that to `lib/kit/courses.ts`.

A film is shown once it is in `lib/kit/films.json` and its `.mp4` and `.jpg` are in `public/kit/film/`. Every cover is fetched as the page opens, so keep it to 540 across.

A film can't carry anybody's address, because it is made once. It leaves room for one in its last three seconds, and the piece in the set `sticker`, the address in its bar with nothing round it, is what goes there in the app they post from.

Every person and result in the pictures and films is made up and says so. Their addresses are kept back in `lib/hosts.ts` (`CLAIM_RESERVED_USERNAMES`), so a page can never open behind one. Do the same for any new one.

## A full lecture room

The kit has a minute to say in a lecture. Everybody in the room is on one Wi-Fi, which counted as one person for the start's limits: three drafts and three links a day. Both are forty now, and the checks and emails an hour have risen with them (decision 0045).
