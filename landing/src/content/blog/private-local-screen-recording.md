---
title: 'Private screen recording: why local-first matters'
description: 'Check what a recorder stores and what leaves your device when you share.'
pubDate: 2026-10-18
kind: guide
tags: [privacy, local-first, security]
related: [lensprout-vs-openscreen, record-screen-chrome-automatic-zoom]
---

A chat notification appears halfway through a demo. You blur it before sharing the video. Where is the original frame?

If your recorder uploads raw footage for processing, the server may already have a copy. With local recording, editing and export, you can review the finished file before sending anything.

## What a recording can reveal

- Notifications can show message previews, email subjects and calendar invites.
- Tabs and bookmarks can identify clients, internal tools and projects.
- Dashboards can expose customer records and financial data.
- Terminals and forms can show tokens, passwords and one-time codes.
- Some recorders also collect click and typing data to generate effects.

## Check where processing happens

Cloud recorders can upload a raw recording, apply effects on a server and return a link. The provider’s retention rules, security practices and staff access then apply to the original. Someone could forward or guess the link, or it could stay public longer than intended.

For a local workflow, look for a recorder that stores projects on your computer, uses your device’s encoder to render effects and exports a file you can inspect. Check whether you can record without creating an account tied to your videos.

## What Lensprout keeps

Lensprout has no server or account. The extension records, edits and exports on your device. You can inspect the source code under the MIT license.

**Original recording and edits.** Lensprout keeps the original in your browser profile and saves edits separately. A blur hides sensitive details in the exported video. The original still contains those pixels.

**Input data.** On supported Chrome pages, Lensprout notes clicks and typing positions for automatic zoom. It skips password, one-time code and payment card fields. The input timeline keeps shortcuts such as `Ctrl+K` for the optional overlay without storing the text you type. Text visible on screen can still appear in the video.

**Removing the extension deletes its recordings.** Export any videos you want to keep before uninstalling.

## Questions to ask before recording

1. Does the recorder process video on my device or on a server?
2. Does it upload anything before I choose to share?
3. What input data does it collect?
4. Can I record without an account?
5. Can I inspect the source code or read a clear privacy policy?
6. Can I blur or cut sensitive sections before export?

## Before you share

Turn on **Do Not Disturb**, use a separate browser profile with demo data and capture a single window when possible. Watch the exported file before sending it.

For two MIT-licensed recorders that keep projects local, see [Lensprout vs OpenScreen](/blog/lensprout-vs-openscreen/).
