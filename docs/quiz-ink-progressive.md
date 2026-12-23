# Quiz ink: progressive placement
The owner requested that only margin annotations render progressively after grading. The verdict, result and explanation remain independent. The annotation engine explores the same candidate positions and verifies the same exact text/path intersections as before. Width measurements are batched, duplicate half-pixel search grid positions are skipped in original order, and the curve/segment tests use lossless bounding-box rejection. A cooperative generator yields within text extraction, grid search and arrow routing; the fresh-answer driver schedules about five to ten milliseconds of work per animation frame, adapted to the observed frame interval (individual DOM operations are not hard real-time bounded). Each accepted annotation is reserved before the next, and its underline, note and arrow reveal together over 140 ms, with at least 18 ms between starts. The geometry is fixed rather than moving or spacing options. Incomplete computations are cancelled on navigation, resize or hiding; only completed geometry is cached. Historical cache hits restore the final state without replay. Cold historical restoration retains the previous synchronous measurement behavior; it is not a persistent disk cache.

## Validation
Run:
- `node tools/validate-stable-pages.js`
- `python tools/validate-quiz-ink-browser.py --chrome <chromium> --tailwind <local-tailwind-js>`
- `python tools/validate-quiz-ink-motion.py --chrome <chromium> --tailwind <local-tailwind-js>`
- `python tools/validate-quiz-ink-progressive.py --chrome <chromium> --tailwind <local-tailwind-js>`

These browser tests use original question-bank fixtures and isolated storage, not user data. The progressive test uses mobile widths 390 and 320 and a fourfold CPU slowdown; it checks immediate verdict, several separately revealed corrections, opacity transitions, unchanged coordinates, cache reuse and cancellation. Frame timing is environment-dependent; a physical Honor device is not validated. No question data, selection or grading logic is changed.

Speed tuning (2026-12-23): in one matched Chromium run at 4× CPU throttle using `wen2026-156` (three placed notes), time from submission to the last note settling changed from 3593 to 1996 ms at 390 px and 3354 to 1997 ms at 320 px. Consecutive note appearance intervals changed from 1036/695 to 477/371 ms and 733/1004 to 387/537 ms, respectively. Final note positions/text matched the prior run; these are isolated browser measurements, not physical-device guarantees.
