# Form / Flow workout tracker

A private, mobile-first workout and health log built around the included evidence-based weekly program. It is a static
site: no account, server, database, or paid service is required for workout logging. Optional Weekly AI Review can use
a separately configured backend and OpenAI API; its default mock mode requires neither.

See the [weekly schedule and evidence review for training in your 40s](WORKOUT_PLAN.md#training-in-your-40s).
Monday bike intervals are optional in Block 1. Thursday speed work replaces them in Block 2.
Unchecked optional sets stay out of the completion count. The Week view reports cardio time across intensities.

## Add another weekly plan

Create `plans/your-plan/plan.json` and push it to `main`. The build discovers valid plan folders automatically and adds
them to the app's workout-plan picker. Copy the included example and follow [plans/README.md](plans/README.md); no app
code or registry edit is required.

Plan files are public programming content. They must not contain personal information. Each plan's workout history and
exercise settings are kept separate in the visitor's browser.

## Use locally

Because the app uses JavaScript modules, serve the folder with a small local web server:

```sh
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Log extra cardio

On any scheduled training day, choose **+ Add extra activity** below the planned exercises. Select walking, cycling,
elliptical, swimming, running, HIIT, or a custom activity; then choose time, time plus calories, distance plus time, or
distance as the primary measurements. Every option includes RPE.

For planned cardio and extra activities, expand **Machine & wearable metrics** to record distance (km), duration
(minutes and seconds), calories (kcal), average RPM, and average heart rate (bpm). All readings are optional; values
already shown in the main row are not repeated. Switching between cardio measurement options preserves entered
readings. Saved readings reopen when you revisit the workout and are included in drafts and JSON backups.
Optional machine readings are not copied by **Use Last**, **Fill empty sets from set 1**, or **Fill from last session**.

Select **Save this setup as a reusable activity** to add the configuration to the activity picker. Reusable activities
and completed extra-cardio records are stored in the browser and included in JSON backups. The Week
view shows the selected week’s combined planned and extra cardio. Progress starts with a four-week training and
recovery snapshot, then shows exercise detail and an eight-week cardio duration trend.
Only checked sets count toward workout days, exercise trends, cardio totals and recovery prompts.
Unchecked values stay available for editing and reuse.

## During a workout

Under **Progress → Weight or waist**, save either measurement independently or enter both. Adding a measurement
for an existing date keeps any value left blank. Missing measurements appear as a dash in history and are omitted
from the chart; partial entries are included in JSON backups. Choose **Edit** beside a recent entry to correct its
weight or waist, then **Update measurements**. **Cancel** leaves the saved entry as it was.
The panel shows a seven-day weight average with its reading count and independently dated latest weight and waist.
It compares adjacent seven-day averages only when both contain at least three readings; missing days stay missing.
For consistent tracking, use similar morning weigh-in conditions and measure waist every few weeks.

Changes on the Today screen are automatically saved as a local draft. If the browser reloads or discards the tab,
the draft will be restored. Passphrase protection is optional under **Data**. When enabled, drafts and records are
encrypted and **Keep unlocked for two hours** retains a non-exportable decryption key until the fixed expiry time.
The passphrase itself is never stored. **Save workout** records a session once you log activity, including a partial
workout. If you enter only notes or a joint response, **Save day note** keeps them with the date and excludes that
day from workout totals.

On phones, **Save** sits beside Today, Week, Progress, and Data. Its **Draft** label means your changes are
stored locally but have not yet been saved as a workout. The full save status appears below the workout review.
While entering a set, navigation and the rest timer make room for **Next**, **Complete set**, and **Done** above
the keyboard. **Complete set** checks the set and starts its rest timer; **Done** closes input without checking
the set. Editing a completed set does not restart rest. The timer continues counting while you type.

If saving fails, the form and existing draft remain available for retry, and the previous saved workout is kept.
Both Save controls pause during a final write. Edits made during that write stay in a separate draft, so saving
cannot replace newer inputs. Date navigation waits for the current edits to save before replacing the form.

**Fill from last session** uses the previous logged workout for the same weekday and plan to fill blank fields in
matching, unchecked sets. Today's entries, set count, effort, and notes are preserved. Changing **Measure** to
**Reps only** remembers each set’s weight. Switching back to **Weight × reps** restores it, including after a
reload. The app asks before discarding other recorded values that the new measurement cannot show.

For repeated working sets, enter the first set and choose **Fill empty sets from set 1**. The app copies load and reps
(or the equivalent primary measurements) into blank fields while leaving RIR/RPE and any values already entered alone.
**Use Last** keeps the number of sets currently planned for today and fills every set with the reusable values from the
final logged set of the previous workout. It leaves every completion box and RIR/RPE field clear. It also clears
pull-up performance/recovery qualification checks, so importing values
cannot mark the current exercise complete. The lookup searches every earlier saved workout and local draft, so
skipped weeks do not hide the most recent entry, including a lighter deload workout.
After importing once, **Use last** becomes **Load more**. Choose an earlier workout by date and last-set values
to import it using the same rules, or **Cancel** (or Escape) to keep your inputs. Edited values require confirmation
before replacement. History stays within the selected plan and exercise variation; switching workout, variation,
or measurement resets the button to **Use last**.

Every built-in exercise includes a collapsible **Quick form guide** covering setup, execution, the main thing to watch,
and a substitute when appropriate. Folder-based plans can provide the same guidance in `plan.json`.
Load-based exercises also show **How to record load**, with equipment-specific conventions for built-in exercises.
Old loads stay as entered. Compare sessions using the same equipment and load convention.

For paired dumbbells, enter the weight of one dumbbell. Progress shows combined work for the pair and
the work as entered. Two 12.5 kg dumbbells for 10 reps give 250 kg × reps of combined work and 125 kg × reps
per dumbbell. Best set, estimated max and future targets use the entered weight. For Bulgarian split squats,
choose **Alternatives → Bulgarian split squat · Two dumbbells** to use this convention. Leg exercises use
the recorded reps per leg. Unspecified equipment and custom plans keep the entered load for work calculations.

For hip abduction, standing and seated calf raises, tibialis raises and controlled step-downs, select **Equipment**
before entering sets. Bodyweight uses reps only. Weighted options show the relevant load and reps. A seated calf
machine with a shared lever uses all added plates, while separate levers use plates per side. Each setup keeps
its own history, including the default. Earlier entries with unspecified equipment remain separate and editable.
For one-arm cable work and hammer curls, enter reps per arm and check the set once both sides are done.

Exercises with a substitute advertise **alternative available** in the guide header. Assisted Nordic hamstrings also
show an **Alternatives** button for logging machine curls, slider/stability-ball curls, or bridge walkouts without
replacing the planned exercise or rewriting earlier logs. Friday uses Bird Dog by default. When hands-and-knees support bothers
your shoulders, choose supine heel slides in **Alternatives**. Supine abdominal bracing is also available.

On first open, unlock or backup restore, the tracker resets the old built-in Nordic **weight + reps**
preference to **reps**. Older versions could inherit this preference from machine curls and did not record
its source. Saved workouts and drafts keep their measurements. If you chose that preference yourself, select
it again once. **Use last** fills the current workout without changing future defaults.

Pull-up sessions include a six-step performance roadmap with separate same-day technique and following-morning
recovery checks. The Week view groups the 18 long-run stages into four phases, retains each workout’s assigned stage,
and offers explicit repeat, step-back, and criteria-gated advance actions.

The built-in plan uses a brief Monday lunge-twist warm-up and a separately logged, low-fatigue Wednesday Mobility A
sequence. Each mobility movement is logged on its own rather than as one combined set.

On the first visit each day, a non-blocking **Daily Check-in** asks only for inputs that are due: last night's
sleep and recovery from workouts in the previous two days. Recovery is one tap: **Yes / Not yet / Not sure** to whether
joints and usual energy are back to normal. Answers save immediately to the browser and update the original workout
and any matching draft. Nightly sleep records calculate
the current weekly average without replacing legacy weekly sleep logs. The check-in can be deferred or skipped.
Review asks only about the workout itself. Existing later-day and morning ratings remain available when viewing old
records. An optional evening joint check appears when returning after 6 pm, at least an hour after saving a workout; it never
counts as next-morning recovery. Missing or uncertain answers stay unknown.

After saving a built-in workout, **What should I do next time?** walks through completed progression exercises. It asks
about technique and asks about the hardest set's reserve only when set-level RIR is incomplete. Easy runs use logged
RPE or a conversational-effort question. Already answered questions are skipped, with **Edit answers** available.
Recommendations use the actual set targets and recovery; load and pull-up increases require two successive qualifying
sessions at the same difficulty. The running stages keep their own advancement rules. **Use this next time** explicitly
accepts a future target. **Keep my current plan** keeps the existing prescription. Suggested loads and reps appear
in the next workout. Checking a set records the suggestions
in its blank fields and keeps any values you entered. Load changes require an equipment-appropriate value
from the user. Past results are preserved. These suggestions do not automate
Block 2 quality-run programming or custom folder plans.
Below the top of a rep range, a complete session with clean technique, enough reserve, and normal recovery can suggest
one more total rep at the same load or assistance, such as 8/8/8 → 9/8/8. The accepted target gives each set its own
rep suggestion. Stop sooner when the extra rep would use up the prescribed reserve. Incomplete sessions, mixed loads,
or missing recovery/effort do not qualify for this rep increase.

The web Next Session review shows completed working-set loads and up to five recent matching workouts beside the next-load choice.
Use the slider, ± buttons, a past-load button, or direct entry; adjust the step to match your equipment.
The initial value is today’s comparison load, not an automatic recommendation. Changes still require acceptance,
and assisted pull-ups show that more assistance makes the exercise easier.

The current built-in plan is also available as [WORKOUT_PLAN.md](WORKOUT_PLAN.md). It is generated from `lib.js` during
`npm run build`; after changing the built-in plan, run `npm run sync-plan` and commit the updated Markdown together with
the code change.

## Publish on GitHub Pages

1. Create a GitHub repository and add these files.
2. Push to the repository's `main` branch.
3. In **Settings → Pages**, choose **GitHub Actions** as the source.
4. The included workflow checks and publishes the site automatically.

The app works at both a user/organization Pages domain and a repository subpath because all asset links are relative.

## Data and backups

Workout logs, in-progress workout drafts, body measurements, sleep records, reusable activities, and preferences are
stored in the current browser without requiring a login. **Data → Enable passphrase** optionally moves those records
into an AES-GCM encrypted vault. The encryption key is derived from the user-created passphrase and is normally kept in
memory. When the two-hour option is selected, a non-exportable Web Crypto key is retained in that browser with a fixed
expiry; it is not the passphrase and cannot be exported as raw key material.

The passphrase is never stored or uploaded and cannot be recovered. If it is forgotten, the only in-app recovery is to
erase the encrypted vault and start over. While protection is enabled, **Data → Lock app** immediately clears the
remembered unlock key. After unlocking, **Data → Remove passphrase** returns the records to passphrase-free browser
storage without deleting them.

Use **Data → Download backup** regularly. Importing a valid Form / Flow JSON backup replaces the records currently stored
in that browser.

The app contains no analytics, advertising, external fonts, or third-party scripts. By default its Content Security Policy
allows only same-site connections. Configuring Weekly AI Review adds exactly the configured backend origin. With explicit
opt-in and a manual real-review request, selected completed records, notes, goals/constraints, recorded health measurements,
computed comparisons, and previous recommendation decisions go to that backend and OpenAI. Drafts, vault passphrases,
encryption keys, and unrelated preferences are excluded. Mock mode sends nothing. Reviews and decisions use the same local
storage/encrypted vault and portable JSON backup as workout records. The backend keeps no permanent workout database;
successful responses may remain in process memory for up to ten minutes to avoid duplicate API spend. OpenAI's API data
retention policies apply. GitHub serves public app/plan files, not the optional review endpoint.

Exported JSON backups are intentionally portable and are not passphrase-encrypted, so treat them as private health data.
Backup filenames and the local source plan are excluded by
`.gitignore` to help prevent accidental publication. Use **Data → Erase local data** before giving someone access to a
shared browser profile or device.

## Weekly AI Review

Open **Progress → AI Review**. The default period is the last completed Monday–Sunday week in **Asia/Singapore**;
choose **이번 주 · 진행 중** for the partial current week. Reviews are in Korean, and compare the selected plan's completed
records with the preceding four weeks. Missing entries stay unknown and unsaved drafts are excluded.
The count beside the dates includes saved workouts with at least one checked set. For an empty week, the panel
offers another eligible week or takes you to today's workout.

The default **모의 응답 · 전송 없음** mode is a clearly labelled, local demonstration, not live AI advice. Saved reviews can be
reopened without another request. Changed inputs show a stale notice; **명시적으로 다시 분석** explicitly regenerates a review.
For each recommendation choose **적용함 / 아직 / 건너뜀**; this records a decision without changing workout targets or
progression rules. Later reviews carry those decisions forward. Goals and user-reported constraints can be edited in the panel.

See [WEEKLY_AI_REVIEW.md](WEEKLY_AI_REVIEW.md) for exact backend, API key, authentication, endpoint, CSP, and deployment setup.
No secret belongs in the static app, GitHub Pages variables, or chat. This implementation does not deploy the service.

## Checks

```sh
npm test
npm run build
```

The production-ready static files are written to `dist/`.

## Health note

This app organizes informational exercise guidance; it does not diagnose or treat medical conditions. Consult a doctor,
sports physiotherapist, pelvic-health physiotherapist, or qualified trainer for diagnosis, treatment, persistent symptoms,
or individualized clearance.
