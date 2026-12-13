# UI copy: plain language in the editor

Part of ADR 0012. The labels themselves live in `apps/web/src/lib/ui-copy.ts`, so every panel uses the same words.

## Rules

1. **Simple mode never shows engine terms.** Advanced may show exact values, with units spelled out.
2. **Name the result, not the mechanism:** "Fade in", not "opacity 0 → 1"; "Bring to front", not "zIndex".
3. **Speeds are Slow, Normal and Fast.** Exact durations appear only in Advanced, in seconds ("0.6 s", never "600").
4. **Starts are sentences:** "On click", "With the previous one", "After the previous one", "When the slide appears".
5. **Keep it short.** Labels are one to three words; hints are one short sentence.

## Words to avoid in Simple mode

| Avoid                         | Say instead                                    |
| ----------------------------- | ---------------------------------------------- |
| track, keyframe, offset       | animation, start, end, distance (Advanced)     |
| ms, durationMs, delayMs       | Slow / Normal / Fast; "0.6 s" in Advanced      |
| continuityId, link continuity | Smart move, "moves smoothly to the next slide" |
| zIndex, layer order           | Bring to front, Send to back                   |
| trigger, on-click sequence    | Start: On click                                |
| x, y, width, height           | Size & position (Advanced)                     |
| schema, revision, snapshot    | (never shown; "Saved", "Not saved")            |

## Two kinds of animation

- **Element animations** (Animate panel): Fade in, Slide up, Slide down, Slide left, Slide right. Grow and Shrink come with the next schema plan.
- **Slide transitions** (bottom bar): None, Fade, Push, Cover, Smart move. Push and Cover take a direction: Left, Right, Up, Down.
