---
title: 'How to make a GIF of your screen in Chrome'
description: 'Choose the width, frame rate and loop settings for a short screen GIF.'
pubDate: 2026-10-18
kind: guide
tags: [how to, gif, chrome]
related: [record-screen-chrome-automatic-zoom, vertical-9-16-video-from-screen-recording]
---

For a README, pull request, help article or chat message, aim for a loop that shows one change in 3 to 10 seconds. A GIF plays without a video player, but viewers can’t scrub back to a step they missed.

## Record and trim one action

1. Start a [screen recording in Chrome](/blog/record-screen-chrome-automatic-zoom/), make the change and stop. On supported pages, Lensprout uses clicks and typing to place zooms.
2. Trim the start and end so the loop goes straight from the result back to the starting state. Review **Smart trim** suggestions for pauses and idle stretches.
3. Adjust the zoom until the control and its result are both visible. Choose a solid background or a subtle gradient. Photos usually take more space.

## Export a GIF

Open **Export** and choose **GIF**. For documentation, start with **720 px at 15 fps** and turn on looping.

- **Width** can be 480, 720 or 960 px. Try 480 px for chat or 960 px if small labels are hard to read.
- **Frame rate** can be 10, 15 or 20 frames per second. Try 20 fps for fast movement.
- **Loop** repeats the action so viewers can watch it again.

Download the file and check the loop at the size you’ll use. Lensprout renders locally with the same zooms, 3D stage and webcam layout as the preview.

## Reduce the file size

GIF frames use a limited color palette. Width, duration and frame rate all affect how much image data the file needs.

| Change | Effect on size |
| --- | --- |
| 960 px to 720 px wide | Roughly halves the pixels per frame |
| 20 fps to 15 fps | A quarter fewer frames |
| 12 s to 6 s | Half the frames |
| Photo background to flat color | Fewer colors to dither |

## When to use MP4

Use GIF for silent loops and places that strip video. For narration, social posts or clips longer than about 15 seconds, export an MP4. Most documentation tools and chat apps can play short MP4s inline, and the files are usually much smaller.

You can export both formats from one project. For phone screens, see [how to make a vertical 9:16 video](/blog/vertical-9-16-video-from-screen-recording/).
