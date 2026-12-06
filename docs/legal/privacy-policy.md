---
# Rewritten by Claude chat on 17 Nov 2026 to say what the app does after Phases 3 and 4, and nothing more.
# 30 Nov 2026 (Phase 9): the answers to "How did that feel?" reach Maria's totals.
# 30 Nov 2026 (Phase 10): notifications. The daily nudge stays on the phone; news from Maria needs a notification address.
# 3 Dec 2026 (Phase 11, ready for the store): your rights under the GDPR, who is responsible, and the web page for deleting data.
# The app (You → Privacy) and the website (privacy.html) are both made from this file at build time.
# Placeholders in braces are filled from content/site.yaml: {appName}, {teacher}, {publisher}, {contactEmail}.
# {updated} is the date below, written out ("17 November 2026"). Change it whenever the text changes.
# A later phase that starts sending something adds its own paragraph, and says only what the app then does.
updated: 2026-12-06
---

# Privacy

*Last updated: {updated}*

{appName} is a free app of yoga lessons and quiet daily practice by {teacher}. This page says, in plain words, what the app knows about you. The short answer: almost nothing.

## No account, no name

You never sign up. The app does not ask for your name, your email address or your phone number, and it does not read your contacts, your location, your photos or any health data from your phone.

## What stays on your phone

What you do in the app stays on your phone: the lessons, breathing exercises and sittings you finished, your candles, your saved lessons, everything you write in the Journal, and your settings. None of it is sent anywhere. **You → Delete my data** erases it, and so does uninstalling the app.

Two things can leave your phone, and only if you choose: your answer to "How did that feel?", and, if you switch on news from {teacher}, your phone's notification address. The next parts explain them.

If backup is switched on in your phone's settings, Android may include this app's data in your phone's own backup to your Google account. That backup is yours: we cannot see it.

## Your answers to "How did that feel?"

After a lesson, you can tell {teacher} in one tap how it felt. Answering is up to you. When you answer, the app sends its small database which lesson it was, your answer (too gentle, just right or too much) and the feeling you chose, if you chose one; the database notes when it arrived. In place of your name it sends a random number, made by the app the first time you answer (or switch on news from {teacher}) and kept on your phone. That number is not linked to your name, your email address, your phone number or any account. If you answer the same lesson again, the new answer replaces the old one.

{teacher} signs in to read the totals for each lesson. She never sees who answered. The publisher, who looks after the database, can also see each answer with its random number and its time, and uses them only to run the app. Nobody else sees them, and they are never sold or used for advertising.

The database is run for us by Supabase, on servers in the European Union, under [Supabase's privacy policy](https://supabase.com/privacy). Like any server, it receives your phone's internet address with each request. Supabase keeps it in its own logs for a short time, and it is never stored with your answers.

**You → Delete my data** also deletes every answer this phone sent. Without a connection, the app finishes the job the next time it is online. If you uninstall the app without deleting first, your answers stay in the totals with nothing to tie them to you: the random number was only on your phone, so we cannot find them to delete them. Answers are kept until you delete them, or until the app closes down.

## Notifications

Notifications are off until you switch them on, and you can switch them off again in **You → Notifications** or in your phone's settings.

**The daily nudge** is set on your phone, for the time you choose, and skipped on days you have already practised. Nothing about it is sent anywhere.

**News from {teacher}.** If you switch this on, the app asks Google's Firebase Cloud Messaging and Expo's push service, which together carry notifications to Android phones, for a notification address: a long code that lets a notification find this app on this phone. Until you switch it on, the app does not ask for one. The app sends the address to its small database, the one described above, with the same random number as your answers, and nothing else. It is used for one thing: to tell you, at most once a day, when {teacher} shares a new lesson or note. A small program that we run on GitHub sends each notification through Expo's push service and Firebase Cloud Messaging to your phone. Expo keeps the address to deliver notifications, under [Expo's privacy policy](https://expo.dev/privacy); Firebase Cloud Messaging is a Google service, under [Google's privacy policy](https://policies.google.com/privacy). The publisher can see the addresses in the database, and uses them only for these notifications.

When you switch it off, nothing more from {teacher} shows on this phone, the app tells the database at once (or as soon as it is back online), and the address is deleted from the database within a day. **You → Delete my data** deletes it together with your answers; if news from {teacher} is still switched on, the app then sends it again, under a new random number. The address is also deleted when Google tells us that it no longer works, for example some time after you uninstall the app.

## Your journal

What you write in the Journal is kept only on this phone. It is never sent anywhere, and nobody, Maria included, can read it. The weekly look-backs in the Habit and Health journals are worked out on this phone, for you alone: nothing you write is counted or analysed anywhere else. The Health journal never asks about weight, calories or body measurements. If you choose **You → Export my journal**, the app hands the text to the app you pick, such as your email or your notes: from there, that app's own rules apply.

## What the app downloads

The lessons, breathing exercises, sittings, pictures and notes, and the small page that holds the video player, are downloaded from GitHub Pages, a website service run by GitHub. Like any website, it receives your phone's internet address when the app asks for them, under [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

## Videos

Lesson videos are played with YouTube's player. When you play a video, YouTube (a Google service) receives the request as it would on its own website, under [Google's privacy policy](https://policies.google.com/privacy).

## No ads, no tracking

The app shows no advertising and contains no analytics or tracking tools.

## Children

The app is intended for adults.

## Your rights

The law on personal data in the European Union, the GDPR, gives you the right to see the data about you, to have it corrected or deleted, to limit or object to its use, and to take back a choice you made. In this app, sending your answers and switching on news from {teacher} are your choices, and they are used only because you made them and only as this page describes. You can undo either at any time: **You → Delete my data**, and the switches in **You → Notifications**.

The app knows your phone only by a random number kept on the phone, so we cannot pick out your answers from your name or your email address: the buttons in the app are the surest way to reach them. What to do without the app is on the page [Deleting your data](https://invinciricker.github.io/yoga-app/delete-my-data.html). For anything else, write to {contactEmail}. You can also complain to the CNIL, the French authority for personal data ([cnil.fr](https://www.cnil.fr)), or to the authority of the country where you live.

## Who we are, and changes

{appName} is published by {publisher}, in France, who decides what the app collects and is responsible for it. If this page changes, the date at the top changes with it. Questions: {contactEmail}.
