---
title: 'Lensprout vs OpenScreen: two free, open source recorders'
description: 'How a Chrome extension and an archived desktop app track the pointer.'
pubDate: 2026-10-18
kind: comparison
tags: [openscreen, open source, auto zoom]
checkedOn: 2026-10-18
related: [best-auto-zoom-screen-recorders-2026, private-local-screen-recording]
sources:
  - label: 'OpenScreen README on GitHub (siddharthvaddem/openscreen)'
    url: 'https://github.com/siddharthvaddem/openscreen'
---

Lensprout and OpenScreen are free MIT-licensed screen recorders. Both keep recordings local and export MP4 and GIF. OpenScreen can follow the pointer in native apps on macOS and Windows, while Lensprout tracks activity on supported web pages in Chrome.

Before choosing OpenScreen, consider who will maintain your copy. As of 18 October 2026, its GitHub README says the project is **archived and no longer maintained**. The repository is read-only. The authors warn that the app isn’t production grade and that users will encounter bugs. You can still download and fork it.

## Features and platform support

| Feature | Lensprout | OpenScreen |
| --- | --- | --- |
| Type | Chrome extension | Desktop app (Electron) |
| Platforms | Desktop Chrome | macOS, Windows and Linux |
| License | MIT | MIT |
| Status | Available on the Chrome Web Store | Archived, no longer maintained |
| Automatic zoom | From clicks and typing on web pages | Auto or manual zooms that follow the cursor |
| Audio | Microphone mixed with system audio | Microphone and system audio (varies by OS) |
| Webcam | Five layouts, per segment | Picture in picture with shapes and mirroring |
| Export | MP4 and GIF | MP4 and GIF |

## Where automatic zoom works

OpenScreen uses native recording on macOS and Windows, so zooms can follow the pointer across apps. On Linux it records through a browser pipeline and captures only the cursor position. Cursor themes and click effects are unavailable there.

Lensprout needs only the extension on a computer running desktop Chrome. Choose a screen or window in Chrome’s picker. If you switch from a web page to a desktop app, the video continues to capture the selected surface. Place zooms for the desktop app manually in the editor.

## Editing a recording

Both editors let you change zoom depth and timing. OpenScreen’s README also lists annotations, background customization, adjustable zoom easing and pixel-precise zoom positions.

In Lensprout, you can cut or speed up a section and add text, blur or webcam segments on the timeline. Smart trim suggests edits for idle stretches, typing and silence. For a vertical clip, the 9:16 frame can follow the cursor.

You can also add click and keyboard sounds, choose a device frame and tilt, orbit, dolly or swing the shot on a 3D stage. Save the style as a preset to apply it to another recording.

For a native app demo, weigh OpenScreen’s desktop support against maintaining an archived app. For web demos, Lensprout runs inside Chrome. The [private recording guide](/blog/private-local-screen-recording/) covers what to check before sharing either tool’s output.
