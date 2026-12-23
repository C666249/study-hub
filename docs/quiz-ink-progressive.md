# Quiz ink: progressive placement
The owner requested that only margin annotations render progressively after grading. The verdict, result and explanation remain independent. The annotation engine explores the same candidate positions and verifies the same exact text/path intersections as before. Width measurements are batched and the segment test uses a lossless bounding-box rejection. A cooperative generator yields within text extraction, grid search and arrow routing; the fresh-answer driver schedules about five milliseconds of work per animation frame (individual DOM operations are not hard real-time bounded). Each accepted annotation is reserved before the next, and its underline, note and arrow reveal together over 180 ms, with at least 50 ms between starts. The geometry is fixed rather than moving or spacing options. Incomplete computations are cancelled on navigation, resize or hiding; only completed geometry is cached. Historical cache hits restore the final state without replay. Cold historical restoration retains the previous synchronous measurement behavior; it is not a persistent disk cache.

## Validation
Run:
- `node tools/validate-stable-pages.js`
- `python tools/validate-quiz-ink-browser.py --chrome <chromium> --tailwind <local-tailwind-js>`
- `python tools/validate-quiz-ink-motion.py --chrome <chromium> --tailwind <local-tailwind-js>`
- `python tools/validate-quiz-ink-progressive.py --chrome <chromium> --tailwind <local-tailwind-js>`

These browser tests use original question-bank fixtures and isolated storage, not user data. The progressive test uses mobile widths 390 and 320 and a fourfold CPU slowdown; it checks immediate verdict, several separately revealed corrections, opacity transitions, unchanged coordinates, cache reuse and cancellation. Frame timing is environment-dependent; a physical Honor device is not validated. No question data, selection or grading logic is changed.
