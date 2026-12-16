# Bandmate design (v3: highlighter)

Idea: a study desk under warm light. Paper and ink, with one yellow highlighter for what matters.

Palette: paper #F4F1EA, card #FBFAF6, ink #17181B, graphite #5B5E66, rule #DAD5C8.
Accent: highlighter #FFCF33 as a fill (buttons, meters, streak), gold ink #8A6200 for accent text on paper.
Night Desk: paper #121316, accent #FFD43B for fills and text.
Wrong answers and errors use red #B3261E (--bad), never the accent. Fixes use green #2E6B4E.
Criteria: TR burnt orange #C2410C, CC amber, LR green, GRA navy. Only on underlines, tabs and chart lines.
Background: soft radial glows (yellow top right, mint bottom left) and a faint dot grid. No purple or blue gradients.

Type: Fraunces (display, band numbers), Source Serif 4 (essays, passages),
IBM Plex Sans (interface), IBM Plex Mono (timers, counts, labels in caps).

Grid: content width min(1180px, 100% - 2 x gutter), gutter clamp(18px, 4.5vw, 72px), so pages never touch the rail or the edge.
Landing is wider (1320px), 12 columns, left-aligned, asymmetric (7/5 and 5/7). No centred hero with three icon cards.

Motion: Lenis smooth scroll and GSAP ScrollTrigger on the landing only (loaded on demand).
Desk: count-ups, chart line draw-in and XP bar fill on first paint (GSAP, under 900ms).
Elsewhere 150-250ms on transform, opacity and colour. Never transition: all. Reduced motion turns it all off.
Pinned scenes must fit inside 100svh at 1440x900 and 390x844.

Landing section map: 1 hero (marked essay sheet + live band stamp) / 2 marquee of task types /
3 four skills / 4 pinned marking scene / 5 science of the band (lab bench diagrams) /
6 the desk preview (chart, XP, quests) / 7 install as an app / 8 price / 9 FAQ / 10 footer.

Mobile (860px and below): single column; signed-in pages get a bottom bar with four tabs and Search;
44px touch targets; safe-area padding. Installable PWA (manifest, icons, lean service worker, no API caching).

Copy: plain, second person, examiner's tone. No "AI magic", no emoji, no lorem. Keep "IELTS" out of the name and logo.
Audit at 1440x900 and 390x844 before shipping.
