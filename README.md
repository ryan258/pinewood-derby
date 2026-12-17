# Derby Lab

Open [index.html](index.html) directly in a current desktop browser. On macOS, double-click **Derby Lab.command** in Finder or run `./derby` from this folder. Closing the tab stops the app. No install, build, network, account or server is needed.

On Ryan’s Mac, type `derby` in a new zsh session. The personal `derby.local.zsh` hook loads through `~/.zshrc`. Both launchers pin Google Chrome to keep using the same browser storage. To choose another browser, run `DERBY_BROWSER=Safari ./derby` from this folder. Export first and import in the new browser.

## Personal project brief

Ryan’s single-user workbench is for testing pinewood derby choices, comparing predictions against a timer and remembering the setups worth building. Keep startup, voice control, shortcuts, local recovery and portable backups easy. Keep the files together and use the same browser and path so local storage stays available.

## First experiment

1. Press **Space** or choose **Run race**. Both example cars weigh 5 oz. A balances 1.50 in ahead of its rear axle and B balances 0.75 in ahead. This is their only physical difference.
2. Inspect **Speed** and **Energy**. The scene enlarges the cars and the slope. Read the numerical gap for a close finish. You can pause, scrub or replay at 0.1×.
3. Choose **Copy A to B** to start with identical cars. That selects B. Choose **Light wheels** or adjust one parameter. **Test one variable** previews a range of settings for the selected lane. Choosing a preview applies its value.
4. Use **Save car** to save a new build. Editing a saved build keeps its name and marks it edited. **Update** replaces that Garage entry. **Save as new** keeps both. Copying a lane starts a separate build. **Garage → Rank Garage** sorts saved builds by predicted finish, with DNFs last. Pick two to load.
5. **Gap** plots B’s time minus A’s at each station reached by both. Positive means A arrived first. Dashed lines mark the curve. **Where can I gain time?** ranks one feasible step per variable. Each gain starts from the current car, so don’t add them together. **Test two variables** shows up to 25 combinations. Select a time to apply both settings.
6. **Race rules** controls the example limits of 5 oz, 7 in long, 2.75 in wide and at least 3 spinning wheels. Confirm local rules before building. Overall dimensions are eligibility inputs only. Illegal builds can still be simulated, with warnings. A nose-to-rear-axle distance longer than the overall length is flagged the same way. Sweeps disable illegal choices and the ranking of possible gains skips them.

The buttons have spoken labels for system voice control. The keyboard shortcuts work outside the input fields. Space on a focused button activates that button.

| Key | Action |
| --- | --- |
| Space | Run, pause or replay |
| A or B | Select a car |
| R | Return to the gate |
| C | Copy the selected car to the other lane |
| S | Save or update the selected car |
| G | Open Garage |
| O | Open the design optimizer |
| H | Open History |
| M | Log timer readings |
| [ and ] | Previous and next test variable |
| 1–5 | Apply an available sweep result, left to right |
| T | Edit track |
| ? | Open the physics guide |
| Escape | Close the dialog |

**Speak verdict** is optional and off by default. It previews the current verdict and reads results after playback using a local English voice when available. No remote speech service is selected.

## Design optimizer

Select the car you want to beat with **A** or **B**, then press **O**. The first visit runs a quick practical search. Later visits restore the last submitted settings from this workspace. Choose **Find designs** to run them on the selected car and track. A cancelled search leaves the working cars unchanged.

| Design target | What it compares |
| --- | --- |
| Practical build | Starts with stock 2.6 g wheel mass and the entered race limits. Set four-wheel contact if needed. |
| Race rules | Adds 1.7 g wheels and your current wheel mass to the default choices. Verify machining, lubrication and axle rules separately. |
| Most robust | Minimizes the slowest finish or maximizes the lowest finish speed across the selected tracks and tolerance checks. |
| Best single change | Changes one setting or one body package. Check whether the best alternative actually improves your baseline. |
| Theoretical limit | Ignores event limits. Includes up to 8 oz, idealized loss settings and extreme dimensions. Use this for exploring the model only. |

**Parts and balance** controls wheel mass, axle friction, wheel contact and the allowed balance range in inches ahead of the rear axle. **Lock measurements** fixes any listed input at the selected car’s exact value. Locks override parts choices. The balance range and applicable event limits still constrain results. The rule check covers weight, length, width and spinning wheel count. Overall dimensions stay fixed and the rear axle must fit within the body.

The optimizer searches a finite grid. It carries forward unvaried inputs, including your wheel diameter, inertia, axle diameter, rear axle position and rolling loss in ordinary searches. Body packages use the selected car, Classic wedge, Stock block and Low-profile racer values for shape, drag, frontal area and balance height. Locking one of these inputs preserves it across packages. Quick, Thorough and Exhaustive grid sample 2, 3 and 5 weights in the top half ounce respectively, paired with 3, 4 and 9 balance positions. Eligible current values are included. Every unique allowed combination on the selected grid is evaluated. A finer grid can sample different intermediate points.

For a repeatable benchmark, select **Classic wedge** on the default 42 ft track, reset the search settings, then choose **Race rules → Thorough → Find designs**. With the default rules this tests 288 combinations. The predicted best time is 2.9769 s with 1.7 g wheels. **Practical build** finds 2.9910 s with 2.6 g wheels.

**Current + all saved tracks** counts identical track geometry, density and rolling fit once. Ordinary time and speed scores use equally weighted track means. Robust and consistency searches also vary balance by ±0.10 in, axle μ by ±0.01, track rolling loss by ±0.001 and air density by ±0.10 kg/m³ together. **Most consistent time** minimizes the widest within-track time range across the nominal, lower and upper scenarios. These are deterministic comparisons with illustrative tolerances. They do not estimate race probabilities. Any required run that stops short excludes that candidate.

The top three results show the objective score and nominal track predictions. **Compare settings** contains the full input comparison and text download. Gain estimates revert one input at a time on the current track. They can overlap. **Save to Garage** creates an independent build. **Race against my car** loads the other lane and starts playback on the current track. Choose **Restore previous pair** before editing, starting another comparison or reloading to recover the previous lane and timer display. This undo lasts only in the current tab. Save builds worth keeping first.

### Print a design

Press **O** and run a search. Each ranked design has two offline downloads. **Print baseline** offers the same options for the starting car when it finishes the required runs.

- **Build sheet PDF** includes the full settings comparison, dimensions, workshop steps, weight targets and predicted performance on each selected track.
- **Cutting template PDF** includes top, side and bottom views, mirrored axle strips and an underside pocket layout. Print on **US Letter at 100% or Actual Size** with Fit off. Measure both sides of the 1-inch square on each page. For bodies longer than 7 inches, match the registration crosses and overlap the nose and tail sheets by half an inch. Check the assembled length before transferring any marks.

Open **Template settings & ballast** on the chosen result to match the wood width, wheelbase, axle height and raised wheel to your kit. The proposed profiles, pockets and axle tooling are workshop assumptions. Verify event rules, slots, clearances and material thickness. The model's overall width includes wheels and its balance height is above the track.

Optionally enter the assembled car's mass without ballast in grams and its balance in inches from the nose. Both PDFs then show the required ballast and its center, including an estimated split when the two pocket centers can achieve it. Check that the weights fit and confirm the finished balance on the car. Workshop settings apply only to that result and reset on a new search or when the optimizer closes.

## Compare against a physical track

**Measure angle and drop first.** In the stock simulation, changing the ramp from 26° to 30° saves about 77 ms. Raising the drop from 46 to 48 in saves about 41 ms. These are model sensitivities. Neither preset dimension is a track measurement.

1. Press **T**. Measure from the starting pin to the beam along the surface, excluding the stopping section. Measure vertical drop to the flat and the transition radius. The angle helper takes vertical rise and horizontal run in inches. Leave run blank only for an 84 in section measured along the slope. Name the track and save it.
2. Weigh the complete car. Balance it on a narrow edge and measure forward from the rear axle, or choose **Scale & inertia**. Balance equals wheelbase times front load divided by total load. The wheel helper takes a single wheel’s moment of inertia in g·mm² and uses its mass and radius. Number boxes accept extra precision between slider ticks. Wheel count stays integral.
3. Use **A** for the baseline and **B** for an independent check. Alternate launch order and rotate the cars through physical lanes. Press **M**. Paste seconds, one per line in heat order, under each car. Tick **Rotate each heat** and set the lanes on the track. Each car then moves up one lane per heat from its start lane, and the dialog previews the plan. Without rotation, unmarked readings use one lane per car. A lane number after a time, separated by a comma, tab or space, always overrides. For example, a synthetic three-run column could look like this.

   ```text
   3.0600, 1
   3.0620, 2
   3.0610, 1
   ```

4. Choose **Compare and save**. A new timer session keeps raw precision, physical lanes and the original setup. If a car covered all lanes, the app centers that car’s lane means on their unweighted average. It averages those offsets across qualifying cars and subtracts them from readings. Unknown lanes or no complete rotation leave readings unadjusted. If the cars then ran different lane mixes, the verdict is labeled **Lane-confounded**, because lane bias is part of the difference.
5. Check the mean, sample SD, 95% Student t interval and possible outliers. A reading is flagged when its modified z-score, 0.6745 × |reading − median| / MAD, exceeds 3.5. When MAD is zero, the scale is 1.2533 × the mean absolute deviation. Unlike a 3 SD rule, this still works for sessions of 10 runs or fewer. Flagged readings stay in the sample. The measured difference A − B gets a Welch 95% interval, which allows unequal spread between cars. Its degrees of freedom are rounded down. The app names a faster car only when that interval excludes zero. Otherwise it reports "not distinguishable yet". The session can detect the predicted gap δ when δ ≥ (1.96 + 0.84) × SE, which is 80% power at 5% two-sided. The planning estimate is about 2((1.96 + 0.84)σ/δ)² runs per car, rounded up to at least two, with σ² the mean of both cars' variances. A car that ran every lane helped estimate the lane offsets, so its SD and interval use n − 1 − (lanes − 1) degrees of freedom. These are rough estimates assuming independent runs and fixed lane corrections. Repeat runs when spread is zero. A tie has no finite target.
6. Choose **Fit track loss from A and check B**. This finds one rolling loss for the track from A's mean and adds it to every car's own rolling coefficient. A negative value means the track is faster than the cars' settings imply. The total for each car is floored at zero. Car settings and Garage builds never change, so differences between builds, such as polished axles, survive the fit. B's residual is its adjusted measured mean minus the new prediction. A positive residual means B was slower than expected. The fit assumes one shared loss and cannot distinguish all causes of a time difference. An unreachable target leaves the track unchanged.
7. The named track remembers its latest fit, and every prediction on that track includes it: both lanes, sweeps, Rank Garage and History. **Forget fit on apply** removes it. Changing any track input (length, drop, angle, radius or air density) also forgets the fit when applied, because the fit belongs to the conditions it was measured on. Renaming keeps it. Repeat B on the physical track before drawing conclusions about missing physics.

## Model and assumptions

[physics.js](physics.js) converts US dimensions to SI. The track is a straight incline, tangent circular arc and horizontal runout. Gravity is 9.80665 m/s². The body is approximated by a point following the center of mass (COM). The nose triggers both start and finish. If the COM is a distance b behind the nose and h above the surface, its vertical fall is

    ΔH = drop + b sin(θ) + h (cos(θ) − 1)

The COM travels an extra b on the starting incline and b less on the flat. Its arc radius is the surface radius minus h. The simulation approximates wheel rotation from COM speed and neglects the transient pitch of a finite wheelbase. Wheel inertia adds an effective mass equal to the number of spinning wheels times the per-wheel mass times the inertia factor I/(m r²). All four wheels are included in total weight, even when one is lifted. Changing wheel mass while holding total weight constant implies compensating ballast.

    N ≈ m (g cos(θ) + v² / Rcom)       curvature term only in the bend
    Frolling = (Crr + Crr,track) N     Crr,track is the fitted track loss, 0 by default
    Faxle ≈ μ (1 − 4 mwheel / m) N (axle diameter / wheel diameter)
    Fair = ½ ρ Cd A v²
    d(v²)/ds = 2 (mg sin(θ) − Frolling − Faxle − Fair) / meffective

The solver uses midpoint work in steps of at most 4 mm, split at the tangencies, and integrates time from endpoint speeds. It stops a car at zero kinetic energy and reports DNF. The race animation maps the station of each sample onto an illustrated profile. Real millisecond accuracy is unverified. Launch delay, lateral stability, guide rail impacts, surface irregularities, wheel slip, lane differences and rules compliance are outside the model. A rearward bias can improve idealized times while degrading stability.

The model draws on [Mann et al., Dynamics of a gravity car race with application to the Pinewood Derby](https://ms.copernicus.org/articles/3/73/2012/), especially the energy balance and force terms. It simplifies the vehicle and transition dynamics. Aluminum presets use [BestTrack gate-to-timer distances](https://www.besttrack.com/track_specs.html) and the [48 in radius](https://www.besttrack.com/faq.htm). The 46 in drop, 26° angle, air density and car coefficients are illustrative assumptions. The presets are editable examples.

## Saving and verification

The browser key remains `derby-lab-v1`. [store.js](store.js) upgrades version 1 and 2 workspaces and JSON backups to version 3. Version 2 fits wrote the fitted value into the cars. Those cars keep their values and the old fit marker is dropped, so refit to get a track loss. It fills missing numeric car fields with stock values and clamps finite car inputs to their supported ranges. Legacy timer values have unknown lanes. Existing history is preserved, including possible duplicate measurements from older versions. Review those before analysis. New playbacks skip an unchanged latest setup and never copy timer readings. Only unmeasured playbacks count toward the 50-entry limit.

**History** filters measured runs, reloads setups, deletes individual entries after confirmation and exports the raw measurement log or current race trajectory as CSV. Predictions are recalculated by the current solver. **Garage → Export backup** saves a portable JSON copy of the working pair, lane, rate, Garage, tracks, rules, speech preference, optimizer settings and history. The header shows time since the last export request. Confirm the download completed before clearing data. Import checks the file and asks before replacing the workspace.

Keep the browser, profile and file path consistent. If another tab changes storage, this tab stops saving. Export unsaved work before reloading. If data is unreadable, **Download stored data** preserves the exact text. **Start fresh** requires confirmation. If storage is blocked or full, **Session only** means you need an export before closing.

Use Node 22 or newer for the focused physics checks. Node is unnecessary for normal use.

```sh
node --test physics.test.js
node --test store.test.js analysis.test.js
node --test optimizer.test.js benchmark.test.js
node --test workshop.test.js
```
