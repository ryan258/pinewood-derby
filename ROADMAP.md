# Derby Lab review and roadmap

## Execution record · 2026-12-17

Second full review recorded in [REVIEW-2026-12-17.md](REVIEW-2026-12-17.md) (Bursts 5–7).

| Scope | Outcome |
| --- | --- |
| Burst 5 (done) | R1 (`track.rolling` track-level loss, schema v3 with v2→v3 migration, cars and Garage builds untouched by fits), R2 (modified z-score outlier check), R3 (Welch 95% CI on A − B, 80%-power planning), R4 (Rotate each heat with plan preview, Lane-confounded label), R5 (fit dropped when track inputs change), R6 (lane-offset degrees of freedom), R7 (async voice list), R8 (rear axle beyond overall length) and R9 (this record). Browser passes covered R1, R3, R4, R5 and R7. |
| Outside the sequence | A design optimizer ([optimizer.js](optimizer.js), [optimizer-ui.js](optimizer-ui.js), [optimizer.css](optimizer.css), shortcut **O**), three Benchmark presets, and offline workshop PDFs ([print-pdf.js](print-pdf.js), [workshop.js](workshop.js), [workshop.test.js](workshop.test.js)) for build sheets, 1:1 cutting templates and ballast placement were added. Together they cover part of C1, C3 and C4. |
| R10 (done) | First commits made by Ryan. GitNexus policy set in [AGENTS.md](AGENTS.md): pre-commit change detection is mandatory, impact checks before edits are advisory. |
| Open | Remaining Burst 6 items (B1, C2, A4/A5, C6, D3, plus standalone print/ballast access outside the optimizer) and Burst 7 as planned in [REVIEW-2026-12-17.md](REVIEW-2026-12-17.md). Burst 7 stays gated on real timer residuals. |

**Verified state:** `node --test *.test.js` passes 42/42 (13 analysis, 1 benchmark, 7 optimizer, 8 physics, 6 store, 7 workshop). Source footprint: [physics.js](physics.js) (110 lines), [store.js](store.js), [analysis.js](analysis.js), [optimizer.js](optimizer.js), [optimizer-ui.js](optimizer-ui.js), [print-pdf.js](print-pdf.js), [workshop.js](workshop.js), [app.js](app.js), [artwork.js](artwork.js), [index.html](index.html), [style.css](style.css), [optimizer.css](optimizer.css).

## Execution record · 2026-12-16

| Scope | Outcome |
| --- | --- |
| Burst 1 | Implemented C1–C6, C9 and C14. [store.js](store.js) handles version 2 migration, history and validation. The header provides backup age and export. |
| Burst 2 | Implemented E1–E5. [analysis.js](analysis.js) handles timer statistics, lane corrections, a single-loss fit and measurement helpers. Named tracks keep their latest fit. |
| Burst 3 | Implemented E6–E11. Includes rules, sensitivity, gap chart, ranked Garage, two-variable sweep, keyboard shortcuts, local speech option and a personal zsh launcher. |
| Additional fixes | C7, C10–C13 and the documentation updates are in place. C15 remains an owner decision. Repository rules and Git state were preserved. |
| Burst 4 | Gated, including C8. No real calibration data was supplied. Synthetic checks cannot justify adding E12–E17. |

[README.md](README.md) covers the current workflow and data format. To resume, measure a track, collect rotated A/B readings, fit A and repeat B. Keep the measurement CSV and backup. Start an advanced item only when a repeatable residual points to it.

**Verification** included the stock solver regression, migration and measurement policy, synthetic calibration, a temporary DOM exercise and one isolated offline Chromium pass using the local HTML file. The browser pass checked viewport widths from 320 to 1440 pixels, Garage updates, track setup, timing, fitting, replay, reload, downloads, backup restore, experiments, storage conflicts and corrupt-data recovery. Physical timing and audible speech remain unverified. GitNexus pre-edit impact checks ran. Change detection lacked a HEAD commit for comparison.

## Original review and proposals (historical, as of 2026-12-16)

The sections below describe the untracked working tree before Bursts 1–3, reviewed 2026-12-16. For the current review and Bursts 5–7, see [REVIEW-2026-12-17.md](REVIEW-2026-12-17.md).

Evidence labels:

- **Verified** means a command ran and showed it.
- **Code** means it was read in the source but not run.
- **Inference** is reasoning without a measurement.
- **Unknown** needs a measurement or a decision.

The initial review had no browser pass. [AGENTS.md](AGENTS.md) asks for approval first.

## 1. Where the project stands

Derby Lab is a local, single-user pinewood derby workbench. You open `index.html` directly. It needs no build, server, or network.

| File | Lines | Role |
| --- | --- | --- |
| [physics.js](physics.js) | 108 | Pure solver (UMD): track geometry, the work-energy integrator, sampling, and A/B comparison |
| [physics.test.js](physics.test.js) | 58 | Six `node:test` checks: analytic lossless speed, constant-acceleration start, energy-ledger closure, step convergence, comparisons, and DNF |
| [app.js](app.js) | 504 | All UI: state, validation, localStorage, dialogs, race playback, charts, sweep, Garage, History, CSV/JSON export |
| [artwork.js](artwork.js) | 143 | Original SVG scene, car art, and the mapping from station to screen |
| [index.html](index.html) / [style.css](style.css) | 79 / 161 | Layout, icon sprite, and responsive CSS |
| `derby`, `Derby Lab.command` | 4 / 4 | macOS launchers: `open index.html` |

**Status checks (verified):** `node --test physics.test.js` passes 6/6 on Node 22.22. One simulation takes about 0.14 ms over 2,807 samples. A slider tick runs 7 simulations, which is about 1 ms. Performance is not a concern.

**Strengths to preserve:**

- The solver is clean and separate from the UI. Units are explicit.
- The physics tests are real: analytic solutions, energy closure, and convergence.
- The README is honest about the model's limits.
- User strings are escaped everywhere they are rendered.
- Import validates the backup and asks before replacing.
- Classic `<script>` tags are the correct choice. ES modules will not load from `file://` in Chrome, so keep this constraint.

**What the model says today (verified, stock car, default 42 ft track):**

- Stock car: 3.056 s. With zero losses: 2.924 s.
- The losses are axle 0.136 J, air 0.137 J and rolling 0.050 J, out of 1.69 J of potential energy.
- Time gained per realistic step of improvement, best first:

| Change | Time gained |
| --- | --- |
| Axle μ −0.03 | 16.0 ms |
| Rolling −0.002 | 15.6 ms |
| 3 wheels instead of 4 | 14.5 ms |
| Wheel inertia factor −0.1 | 10.3 ms |
| Cd −0.1 | 9.7 ms |
| Area −0.5 in² | 8.3 ms |
| Wheel mass −0.4 g | 8.1 ms |
| Axle diameter −0.01 in | 7.4 ms |
| Weight +0.25 oz | 5.0 ms (illegal past 5 oz) |
| Balance −0.25 in | 2.3 ms |

  - **Inference:** for the default car, axle polish and wheel work outrank rear weighting by about 7 to 1. That is the opposite of folk wisdom and worth confirming on a real track.

## 2. Corrections, by severity

### High: these lose or corrupt data

**C1. History records every playback, and replays duplicate timer readings (verified).**

- The problem:
  - Three identical playbacks create three History rows.
  - After **Check with timer**, each Replay saves the same measured times again. Two replays produce three records carrying one reading. This makes one measurement look like a repeated experiment.
- Cause (code):
  - `play()` sets `record=true` on every run from zero.
  - `saveRace()` copies `state.measured`, which survives until the next edit.
- Fix (S): in `saveRace`, skip the save when `{cars, track, measured}` matches `history[0]`, and clear `state.measured` from playback records. Only **Check with timer** should save measurements.

**C2. Real measurements are evicted by playback noise (verified).** 50 playbacks after a timer check push the measured record out of the 50-entry cap.

- Fix (S): cap only the entries without measurements. Keep every measured record, or give them their own cap of about 500.
- `validate()` must accept the larger history.

**C3. Any schema change silently hides all saved data (verified).**

- Remove one car field from the stored data and the app starts empty in **Session only**. Garage and History do not show, and the UI offers no way to recover. The stored data itself is untouched (verified).
- Adding any new car parameter later, such as rail friction, will trigger this for every existing workspace and backup.
- Fix (M), before any new parameter:
  - Add `migrate(data)`. It fills missing car fields from `stock`, clamps values to range, and bumps `version`.
  - When migration fails, show a dialog with **Download stored data** (the raw localStorage text) and **Start fresh**.

**C4. Inputs and backups force values onto the slider's step grid (verified).**

- A wheel weighed at 1.37 g, or a fitted μ of 0.062, is rejected by the number box. It "restores" to the slider value.
- A backup containing such a value fails import completely.
- Cause: `validFields` checks the step grid, so the slider's step doubles as a validation rule.
- Fix (S):
  - Number inputs get `step="any"`.
  - Validation checks only finite and in range.
  - Sliders keep their coarse steps.

### Medium: these mislead or slow the workflow

**C5. Editing a Garage build renames it "Custom wedge" (code).** **Save car** always appends, so tuning one car clutters the Garage with duplicates.

- Fix (S):
  - Keep the name and show "edited".
  - Offer **Update "Name"** next to **Save as new**.

**C6. Claude sessions never see the project rules (verified).**

- This session loaded `CLAUDE.md` only, and that file is just the GitNexus block.
- The project guidance lives only in `AGENTS.md`: single-user, the physics gate, ask before a browser pass.
- Fix (S): add the line `@AGENTS.md` to the top of `CLAUDE.md`. Then the duplicated GitNexus block can be dropped from one of the two files.

**C7. The default ramp angle is an unlabeled guess with a large effect (verified, plus sources).**

- 26° → 30° changes the stock time by 77 ms, which is 11× the balance experiment the README leads with.
- A drop of 46 → 48 in changes it by 41 ms.
- BestTrack publishes the start-gate height (about 4 ft) and the curve radius (4 ft), but not the slope angle.
- Common track plans start near 30° (Pinewood Pro, ABC Pinewood Derby).
- Fix (S):
  - Mark the angle as an estimate in the Track dialog.
  - Add a rise-over-run helper: "measure the rise over one 84 in straight section". Tape measures beat protractors.
  - Put **measure the angle first** in the README.

**C8. The default track shape can't represent many real tracks (unknown).** The solver supports only straight → circular arc → flat. Wooden and many home-built tracks ease from about 30° to 0° over about 12 ft. That shape changes which setups win. See E12.

**C9. The live regions are chatty (code).**

- `#saved` (`role=status`) and `#prediction` (`aria-live`) rewrite themselves on every slider tick. Screen readers may repeat them.
- Fix (S):
  - Write `#saved` only when its text changes.
  - Announce the prediction on `change`, not on `input`.

**C10. Two tabs overwrite each other (code).** The last writer wins with no warning.

- Fix (S): listen for the `storage` event. On a change, stop writing and show a toast: "Changed in another tab. Reload to continue."

**C11. Changing the default browser makes the data look lost (inference).**

- `derby` runs `open index.html`, which uses whatever browser is the macOS default. localStorage belongs to each browser.
- Fix (S): `open -a "${DERBY_BROWSER:-<Ryan's browser>}"`.

### Low

**C12.** Measured times display with `toFixed(3)`, but timers report to 0.0001 s. Show them as entered.

**C13.** History can't delete an entry or filter to measured runs. CSV export covers only the current race, not the measurement log.

**C14.** Test coverage:

- Only the physics has tests.
- No golden-value regression test pins the stock time (3.0561 s), so a silent change to the model would pass.
- App logic can't be tested because it is tangled with the DOM.
- These findings came from a throwaway headless harness that stubs the DOM.

**C15.** Repository:

- There are no commits yet.
- `.gitnexus/` (19 MB) ignores itself, and backups and CSVs are gitignored. Both are good.
- Decide whether `.claude/skills/gitnexus-*` should be committed.
- **Inference:** GitNexus's mandatory impact-before-every-edit rule is heavy process for four source files of about 800 lines. Keep it or drop it. That is your call.

## 3. Architecture proposals

Only the changes that earn their keep:

1. **Extract `store.js` (M).** Move the state shape, `validate`, `migrate`, and history policy (dedupe, caps) into a pure UMD file like `physics.js`. Add `store.test.js`. This makes C1 to C4 testable and is the prerequisite for any schema growth.
2. **Separate UI metadata from validation (S).** `carFields` should drive sliders. Validation should only check range and finiteness (C4).
3. **Version chain (S).** `version: 2` plus an ordered list of migrations, each a pure function on the data.
4. **Let geometry describe the track (M, only with E12).** `geometry()` returns `θ(s)`, `κ(s)` and the tangency stations. Then `simulate` integrates any profile without changing its loop.
5. **Keep:**
   - The classic scripts and no build step.
   - Manual escaping through the single `escapeText`. Use `textContent` for any new free text, such as notes.
   - Two lanes. A/B testing is the core experiment. Comparing more cars belongs to **Rank Garage** (E8), not more lanes.

## 4. Roadmap: four bursts

Each burst is one 2 to 4 week window with a fixed number of items. Your instincts file applies here:

- **Completion test, rule 1:** the work is boxed into a set number of items.
- **Trap 2, the toolchain as a buffer:** Burst 4 is gated on real data, not on enthusiasm.

### Burst 1: trustworthy data (8 items, all S or M)

C1, C2, C3, C4, C5, C6, C9 and C14, built on architecture items 1 to 3. Add a "Last backup N days ago" note in the header that links to Export. Done means saved data survives a schema change, and History contains only meaningful records.

### Burst 2: the calibration loop (5 items)

This is the core hardcore workflow: measure, fit, predict, verify.

**E1. Multi-run timer log (M).**

- Per car: paste or enter several times, each with its lane.
- Show n, mean, SD, and the 95% CI.
- Flag outliers past 3 SD.
- Answer "Can this experiment resolve the predicted gap?" by comparing the gap with the pooled standard error.
- Estimate runs needed with n ≈ 2(1.96σ/δ)².
- Pasting a column of times covers DerbyNet, GrandPrix Race Manager and timer printouts without dedicated parsers.

**E2. One-click fit (S).**

- Pick one loss (rolling resistance by default, or μ). Bisect until the baseline car's predicted time matches its measured mean. Time is monotonic in each loss, so about 40 iterations at 0.14 ms each is enough.
- Then show the second build's residual without refitting. This automates what the README tells you to do by hand.

**E3. Named tracks (S).** A track garage for the home test track, the pack track and the district track. Each track keeps its fitted losses, because rolling losses belong to the track–wheel pair.

**E4. Lane offsets (S).** Estimate a per-lane bias from lane-rotated runs, then subtract it before comparing.

**E5. Measurement helpers (S).**

- Ramp angle from rise and run (closes C7).
- Balance point from two scale readings: COM = wheelbase × front load / total.
- Wheel inertia factor computed from MOI in g·mm², which is how serious builders quote wheels.

### Burst 3: where the time is (6 items)

**E6. Sensitivity ranking (S).** The table in section 1, live for the current car: ms gained per next realistic step, sorted. It must respect rule limits. Today +0.25 oz ranks as a gain but is illegal past 5 oz. This tells a builder what to work on next.

**E7. Gap-over-distance view (S).** Plot the time gap or nose gap against station. It shows whether a race is won on the ramp or on the flat.

**E8. Rank Garage (S).** Simulate every saved build on the current track, sort them, and pick two to race.

**E9. Rules profile (S).**

- Editable limits, defaulting to common BSA values: 5.0 oz, 7 in long, 2.75 in wide, 3 wheels allowed.
- Show a warning badge when the setup breaks a limit.
- Sweeps and the sensitivity ranking stay inside the limits.

**E10. Two-variable sweep (M).** A 5×5 heatmap, for example balance × weight or μ × wheel mass, to show where gains interact.

**E11. Shortcuts and voice (S).**

- New keys:

| Key | Action |
| --- | --- |
| C | Copy |
| S | Save |
| H | History |
| M | Measure |
| [ and ] | Cycle the test variable |
| 1–5 | Pick a sweep result |

- An optional spoken verdict through `speechSynthesis` with a local macOS voice, for example "B wins by 7 milliseconds".
- Add a `derby` alias in `~/.zshrc`.

### Burst 4: advanced physics (gated)

Start an item only after Burst 2's calibration shows a residual that the item would explain.

**E12. Track profile import (L).** Import station and height points, or multiple segments. The solver gets `θ(s)` and `κ(s)` from a smoothed profile (architecture item 4). This covers long-curve wooden tracks and odd transitions.

**E13. Rail-riding and steer loss (L, research).** Add an empirical rail-contact friction term driven by alignment-board drift (inches over 4 ft). Fit it from data. It is the biggest real-world factor the model omits.

**E14. Second-order transition effects (M).** Wheel contact speed through the bend (v·R/(R−h), about 1.4%) and the pitch of a finite wheelbase.

**E15. Axle friction that changes (M).** Velocity-dependent μ (μ₀ + μ₁v), and graphite wear across heats.

**E16. Monte Carlo band (M).** Spread the uncertain inputs to get a ± band on the predicted gap. Then "too close to call" becomes a number.

**E17. Live timer capture over Web Serial (M).** For Microwizard or BestTrack serial timers.

- **Unknown:** whether Web Serial is available from `file://`. Check that before building.
- Only worth it if you own a serial timer. E1's paste box covers everything else.

### Not doing

- Accounts, hosting, and multi-user race management. DerbyNet already does race management.
- A 3D body designer, CFD drag, or a mobile app.
- A framework or build step.
- More than two lanes on screen.

## 5. Documentation fixes

- **README:**
  - Add "measure angle and drop first" with the sensitivities (C7).
  - Add a data-format and migration note.
  - Mention pinning the browser (C11).
- **CLAUDE.md:** import `AGENTS.md` (C6).
- **Physics guide in the app:** state that the angle and track shape are estimates, the same way it already does for drag and friction.

## Sources

- [BestTrack track specs](https://www.besttrack.com/track_specs.html): racing distances of 358, 442 and 526 in, measured from the start pins to the middle timing hole.
- [BestTrack FAQ](https://www.besttrack.com/faq.htm): start gate about 4 ft high, 4 ft curve radius, 3.5 in lanes, center guide ¼ in tall by 1⅝ in wide. No slope angle is given.
- [Pinewood Pro track plan](https://www.pinewoodpro.com/content/pinewood-derby-track-plan.html) and [ABC Pinewood Derby track](https://www.abc-pinewood-derby.com/pinewood-derby-track.php): about 30° at the gate, easing to flat over about 12 ft.
- [Mann et al. 2012, Dynamics of a gravity car race](https://ms.copernicus.org/articles/3/73/2012/): the model's basis.
- No published benchmark time for a 42 ft BestTrack turned up. The model's absolute accuracy stays **unknown** until your own timer data comes in (E1 and E2).
