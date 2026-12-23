# Cold-start study location

The canonical Study Hub entry restores the last actual page in this browser/device. Explicit mine, notes and knowledge deep links take priority. Returning to home commits home, so reopening does not force the user into a quiz.

A versioned localStorage key `studyhub_location_v1` records the active subject, view, exact ordered stable question IDs, current ID, drill flags, redo identity and unsubmitted multiple-choice selections. The normal progress records, redo-round storage and cumulative wrong counts remain authoritative. Only independent drills without a redo record save their session answers in the location record. No answer is resubmitted or graded during restoration. A missing ID or superseded redo round falls back to the subject home instead of restoring the wrong question. Transient overlays are not resurrected; the ordinary browser route stack is rebuilt, so a restored quiz still returns to home.

Restoration waits for the subject bank (including the local complete cache); failure to load the bank does not erase the saved location. Data is not synchronized between devices and can be removed by clearing browser storage. No APK update required.

Regression: `node tools/validate-stable-pages.js`; `python tools/validate-location-browser.py --chrome <chromium> --tailwind <tailwind.js>`. Exercises the actual web entry at 390px/320px with isolated browser storage, close/reopen on the fixed URL, refresh, return then close/reopen, shuffled sessions with pending multiple-choice drafts, result back-navigation, redo identity, and removed question fallback. Browser simulation, not physical Android hardware.
