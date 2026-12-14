# Bandmate design

Idea: a marked script on an examiner's desk. Paper, ink, one red pen. Nothing glows.

Colour: paper #F4F1EA, card #FBFAF6, ink #17181B, graphite #5B5E66, rule #DAD5C8.
Red pen #B3261E is for marks, bands and the one thing to look at. Green #2E6B4E for fixes.
Criteria each own a colour, used only on underlines and tabs: TR red, CC amber #B7791F, LR green, GRA navy #1F3A5F.
No gradients, no glass, no purple, no shadows deeper than a 1px rule.

Type: Fraunces (headings, band numbers), Source Serif 4 (essays and prompts, reading text),
IBM Plex Sans (interface), IBM Plex Mono (timers, counts, bands in tables, labels in caps).
Essays are always set in the serif at 1.05rem+ with 1.8 line height on ruled paper.

Layout: left-aligned, asymmetric grids (7/5). No centred hero, no three-card rows.
Max width 1200px. Cards are flat paper with a 1px rule and 6px radius.

Motion: GSAP + Lenis only on the home scroll scene (underlines draw, the band is stamped).
Everywhere else, 150-250ms on transform/opacity/colour with ease cubic-bezier(.2,.7,.2,1).
View Transitions between pages. Never transition: all. Reduced motion turns it all off.

Feedback: notes are underlines in the criterion colour with a superscript number,
never highlights or pop-ups that cover text. Click or Enter opens the note beside it.

Copy: plain, second person, examiner's tone. No "AI", no "magic", no emoji, no lorem.
Errors say what happened and what to do next.

Mobile (860px and below): single column, write/prompt tabs, criteria 2x2, 44px touch targets.
Audit at 1440x900 and 390x844 before shipping.
