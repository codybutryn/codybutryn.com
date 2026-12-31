# Design: Two doors

**Idea.** One person, two audiences. The rail asks "I need a website" or "I'm hiring", and the page beside it changes. A third, quieter stop, "Things I build for fun", sits under them.

**Layout.** The rail is 27% wide and stays in place on desktop. Under 1000px it becomes a header, and Call and Email buttons stay at the bottom of the screen. There, "Things I build for fun" is a plain text link, and on phones the two doors show their titles only, so the first result fits on the first screen.

**Color.** Set once at the top of `site.css`. Light and dark versions follow the visitor's device.
- Lake `#0c4a5b`: the rail, closing panels and figures
- Coral `#ff7a59`: the main button only, always with dark text
- White page with pale lake `#edf3f3` panels

**Type.** Hanken Grotesk, 400 to 700. Body 17px, nothing under 14px. Sentence case.

**Rules.**
- Lead with the result, then the work.
- Plain words. No made-up results, testimonials or client names.
- Tap targets at least 44px. Text contrast at least 4.5 to 1.
- Keyboard focus is a 3px ring: white on lake, ink everywhere else.
- Concept work is labeled "Sample".
