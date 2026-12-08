# Phase 12: Maria posts from her phone

Written by Claude Code on 7 Dec 2026, as the record of the phase. There was no architect's brief: the owner asked for the phase straight away, with the decisions below. A **new build, version 1.1.0** (photos need a native library).

## What the owner decided (7 Dec 2026)

1. **Her posts go live right away.** Nobody approves them: the owner is not in the way.
2. **She adds photos and anything she wants by herself**, following her guide (the artifact "Maria's content guide").
3. **Free**: Supabase's free plan (Edge Functions: 500,000 calls a month) and GitHub.

## What Maria can do in the app

Signed in as a teacher (**You → Teacher sign in**, at the very bottom), she lands on **Your posts** (also **You → Your posts**):

- **New lesson**: title, one sentence, the YouTube link (the video stays on YouTube, she uploads it there first), a photo, level, minutes, focus (one to three), "Before you start", "You'll need", the flow (poses, each with an optional time in the video and a note), her note, and **Tell students** (on by default).
- **New tip or note**: tip or note, title, one sentence, the text, a photo, a sentence for Home (the newest one is shown there), **Tell students** (on for a note, off for a tip).
- **Change** any lesson, tip or note, the examples included, or **take it away** (asked once).
- **Your page**: her photo, her name, the line under it, the words about her, "Why yoga" (up to six reasons, each with a small picture), her classes (up to 21), the place, the price, how to reach her.
- **Waiting for your yes**: the drafts written for her (Alternate nostril, the four sittings). **Try it** opens it; **Publish** asks once, then publishes it as it is.
- **How lessons felt**, as before (Phase 9).

Not from the phone: series, guided journals, the words of breathing exercises and sittings, `site.yaml`. Those still go through the owner and a session (`docs/ADDING-CONTENT.md`), as does any change she wants to a draft before she publishes it.

Her text travels as she typed it: an empty line starts a paragraph, lines that start with "- " become a list, and nothing she types can become a heading, a link or a picture by accident (the function escapes Markdown). Changing a post written in a file before keeps its headings and bold unless she rewrites its text: the text is sent only when she changed it.

## How it works

1. The app sends the post to a **Supabase Edge Function**, `teacher-post` (`supabase/functions/teacher-post/`), with her teacher sign-in (JWT checked by Supabase, then `public.is_teacher()`). Nothing new in the database.
2. The function checks every field against **the contract** (`lib/contract.ts`, shared word for word with the app, so the phone and the server can never disagree), turns her words into the content's Markdown, writes the files of `content/` exactly as `docs/CONTENT.md` describes, and **commits them to `main`** through GitHub's API with a fine-grained token (Contents, read and write, on this repository only). One commit per post, its message ending "(from the app)": `git log --grep "(from the app)"` lists everything she posted.
3. "Pages" publishes it as it publishes every change of `content/`: live a few minutes later (GitHub's cache is about ten minutes). "Notify" announces the new lessons and notes she asked to announce, as in Phase 10 (`notify: true`, `published` in Nairobi's day).
4. The app shows what was sent as **On its way** until the downloaded content shows it (a change of words: a quarter of an hour), asking again every minute while Your posts is open.

**Photos**: chosen with Android's own photo picker (no permission to read the phone's photos; camera and microphone blocked), drawn again on the phone at 1600 pixels on the long side at most, as a JPEG under 1 MB (which leaves the hidden details, such as the GPS position, behind), and stripped of any that remain on the server. The content build makes the WebP sizes, as for any photo. They are published like every picture of the content: public.

**Limits**: the content check's own limits on every field and on photos (1 MB, 2,400 pixels); 40 posts a day; at most 6 breathing exercises and 8 sittings published at once (`docs/V2.md`).

**Fields the phone does not manage are kept**: a lesson's series, order, aura, `featured` and `published`; a note's `related`. Taking a lesson away also takes it out of the notes that point to it.

**Examples**: the files marked `sample: true` lose the mark only when their text is rewritten from the phone, so example words never reach the store unseen: the release check still stops on the rest. `content.json` now carries `sample` on lessons, notes and the page (optional; older apps ignore it), so Your posts can label them "Example".

## Watch out for

1. **A post never breaks the content.** The function writes only what the content check accepts; its tests read every file it writes through the real content reader (`tools/posting/`). If "Pages" ever fails after a post, a session fixes the file by hand.
2. **Nothing is ever lost.** Every post is a commit: anything changed or taken away can be brought back from the history.
3. **Two changes at once** (her phone and a content session): the function writes on top of the newest `main` and tries again if `main` moved. A content session must start from the newest `main` too.
4. **Keys**: the GitHub token lives only in Supabase's secrets, where the "Teacher posting" workflow puts it from GitHub's. Nothing secret is in the app or the repository.
5. **Old builds**: phones on 1.0.0 never receive this phase (a new fingerprint) and keep working with the new content.

## For the owner

`docs/OWNER-SETUP.md`, "Before Phase 12": two keys as GitHub secrets, Maria's teacher account, and the new build.
