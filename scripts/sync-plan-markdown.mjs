import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";
import {
  EQUIPMENT_OPTIONS,
  EXERCISE_GUIDANCE,
  LONG_RUN_PHASES,
  LONG_RUNS,
  MEASUREMENT_TYPES,
  OPTIONAL_RECOVERY_RULE,
  PULL_UP_STEPS,
  RUN_QUALITY_PROGRESSION,
  STRENGTH_PROGRESSION,
  WEEK_PLAN,
} from "../lib.js";

const root = resolve(import.meta.dirname, "..");

function measurementLabel(measurement) {
  return MEASUREMENT_TYPES[measurement]?.label || measurement;
}

function formatRest(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const minutes = Math.floor(total / 60);
  const remainingSeconds = total % 60;
  if (!minutes) return String(remainingSeconds) + " sec";
  if (!remainingSeconds) return String(minutes) + " min";
  return String(minutes) + " min " + String(remainingSeconds) + " sec";
}

function prescription(exercise) {
  if (exercise.id === "easy-run") {
    return "Block 1: 30 min easy at RPE 2–4 · Block 2: 30–40 min easy + 4 × 20-sec relaxed strides";
  }
  if (exercise.id === "run-2") {
    return `Block 1: 25–35 min easy at RPE 2–4 · Block 2 alternates completed quality sessions: ${RUN_QUALITY_PROGRESSION.base}`;
  }
  if (exercise.id === "long-run") {
    return "Block 1: use the 18-stage progression below · Block 2: 8–10 km easy; walk breaks allowed";
  }
  return exercise.prescription;
}

function guidanceFor(exercise) {
  return exercise.guidance || EXERCISE_GUIDANCE[exercise.id];
}

function exerciseMarkdown(exercise, index) {
  const guidance = guidanceFor(exercise);
  const optional = exercise.optional ? " · optional" : "";
  const rest = exercise.rest ? " · rest " + formatRest(exercise.rest) : "";
  const lines = [
    `${index}. **${exercise.name}** — ${prescription(exercise)}${optional}${rest}`,
    `   - Log as: ${measurementLabel(exercise.measurement)}.`,
  ];
  for (const option of EQUIPMENT_OPTIONS[exercise.id]?.slice(1) || []) {
    lines.push(`   - **${option.equipment}** (${measurementLabel(option.measurement)}) — ${option.prescription}`);
  }
  if (guidance) {
    lines.push(`   - **Setup:** ${guidance.setup}`);
    lines.push(`   - **Do:** ${guidance.action}`);
    lines.push(`   - **Watch:** ${guidance.watch}`);
    if (guidance.option) lines.push(`   - **Alternative:** ${guidance.option}`);
  }
  return lines.join("\n");
}

function dayMarkdown(dayKey, day) {
  const warmup = day.warmup.length ? day.warmup.map((item) => `- ${item}`).join("\n") : "No planned warm-up.";
  const exercises = day.exercises.length
    ? day.exercises.map((exercise, index) => exerciseMarkdown(exercise, index + 1)).join("\n\n")
    : "Complete rest. Ordinary relaxed movement is fine.";
  return [
    `### ${day.label} — ${day.focus}`,
    `**Theme:** ${day.kicker}<br>`,
    `**Estimated time:** ${day.estimate}<br>`,
    `**Sequence note:** ${day.sequenceNote}`,
    "",
    "#### Warm-up",
    warmup,
    "",
    "#### Exercises and activities",
    exercises,
  ].join("\n");
}

function pullUpMarkdown() {
  return PULL_UP_STEPS.map(
    (step) =>
      `- **${step.label}** — ${step.title}: ${step.prescription}. Target: ${step.target} Next: ${step.next}`,
  ).join("\n");
}

export function renderWorkoutPlanMarkdown() {
  const days = Object.entries(WEEK_PLAN).map(([dayKey, day]) => dayMarkdown(dayKey, day)).join("\n\n");
  const baseStrengthSets = Object.values(WEEK_PLAN).flatMap((day) => day.exercises)
    .filter((exercise) => exercise.category === "Strength" && !exercise.optional)
    .reduce((sum, exercise) => sum + exercise.sets, 0);
  return `<!-- AUTO-GENERATED from lib.js (WEEK_PLAN). Run npm run sync-plan after changing the built-in plan. -->

# Form / Flow — Workout Tracker plan

## Training in your 40s

**Keep the twice-weekly legs, push and pull sessions if you already tolerate this schedule. Give Thursday priority
when speed work begins.** The goal is to build muscle and strength while progressing to a comfortable 10 km.
This review covers the prescribed week. Actual training, sleep and next-day symptoms determine how much to do.

| Day | Block 1 · Build to 10 km | Block 2 · Improve speed |
| --- | --- | --- |
| Mon | Legs A. Later bike intervals are optional after two stable weeks. | Legs A only. |
| Tue | Push A and 30 min easy running. | Push A and 30–40 min easy, then 4 relaxed strides. |
| Wed | Pull A, optional easy cardio, then Mobility A. | Same. |
| Thu | Run 25–35 min easy in the morning. Legs B in the evening, including 2 × 8–10 swings. | Alternate tempo and intervals. Start Legs B without swings and with 2 hip-thrust sets. |
| Fri | Push B, carries, Bird Dog and Mobility B. | Same. |
| Sat | Easy long run by stage and Pull B. Swim and extra arm or shoulder work are optional. | Run 8–10 km easy and keep the same Pull B plan. |
| Sun | Rest. | Rest. |

### What the evidence changes

- A [review of 66 studies in adults aged 40–60](https://pubmed.ncbi.nlm.nih.gov/37466877/)
  found that strength training improved leg strength and balance. The studies varied widely. Keep the squats,
  split squats, hinges and controlled step-downs. The six-day split spreads the work across the week.
- **The current strength volume is substantial.** At the first pull-up step, Block 1 schedules up to
  ${baseStrengthSets} strength sets across six days before optional work. That includes core, power and smaller
  accessory exercises. For muscle growth, the weekly work per muscle is more informative. Chest and back
  already get about 12–13 sets each by the estimates below. Keep the current volume and add reps before load.
- The [2026 ACSM position stand](https://pubmed.ncbi.nlm.nih.gov/41843416/) supports
  progressive lifting, fast low-volume power work and leaving reps in reserve. Both practice jumps and working
  jumps now wait for two symptom-stable weeks. Swings drop from up to 36 work reps to 16–20 before deadlifts.
  Stop earlier if speed or landing quality drops. These are practical doses for this week.
- A [2026 umbrella review](https://pubmed.ncbi.nlm.nih.gov/41762427/) found
  similar average strength and muscle gains to lifting alone. A [43-study analysis](https://pubmed.ncbi.nlm.nih.gov/34757594/)
  found smaller gains in explosive strength when both modes shared a session and no clear difference by study
  mean age above or below 40. Keep the split sessions. Monday intervals used to continue alongside Thursday speed
  work, with both on leg days. Allowing at most one hard cardio session a week and spacing sessions by six hours are coaching choices
  to protect lifting quality, Tuesday’s easy run and Saturday’s long run.

**Coming back after time off?** Start with familiar lifts at an easy load and fewer sets. Leave out jumps, swings,
intervals and optional sessions. Use short, conversational run/walk outings if the listed runs are too long.
Rebuild one thing at a time as technique, energy and next-morning symptoms settle. The full schedule assumes
experience with both running and lifting.

### Check aerobic minutes separately

The [Singapore adult guidelines](https://www.healthhub.sg/well-being-and-lifestyle/exercise-and-fitness/150minutes)
and [WHO guidance for ages 18–64](https://www.who.int/europe/news-room/fact-sheets/item/physical-activity)
recommend 150–300 moderate minutes or 75–150 vigorous minutes per week, or a mix, plus strength work for all major
muscle groups on at least two days. Break up long periods of sitting.

Block 1 schedules **55–65 minutes of running plus Saturday’s distance**. The total depends on pace, effort and
activity outside training. Add moderate minutes and twice the vigorous minutes. Use the
[talk test](https://www.cdc.gov/physical-activity-basics/measuring/index.html) to estimate effort. At moderate
intensity you can talk but singing is difficult. At vigorous intensity you pause for breath after a few words.
Count only the qualifying portions of a ride, run or walk. The tracker shows elapsed cardio time.

For example, if three runs provide 30, 30 and 40 moderate minutes and you have no other qualifying activity,
that totals 100 minutes. If recovery is good, build toward five 10-minute brisk walks on training days to reach
150. Count commuting and everyday activity first. Keep easy runs easy and leave Sunday free.

## Using the tracker

This document is the readable version of the built-in plan used by the public Workout Tracker. The app remains the
place to log sets, cardio, body measurements, sleep, pain response, and local drafts.

Passphrase protection is optional. When enabled, the tracker can remember a non-exportable browser unlock key for a
fixed two-hour window. It never stores the passphrase, and **Lock app** clears the remembered key immediately.

During logging, **Use Last** keeps today's planned set count and fills every set with reusable values from the final
logged set of the prior workout. It clears all completion, effort, and pull-up qualification fields.
Importing values never marks today's exercise complete.
The lookup searches every earlier completed workout and local draft, so skipped weeks do not hide the latest entry.

## Mobility placement and limits

Monday's and Thursday's World's Greatest Stretch drills are brief dynamic mobility exercises before lower-body strength training, not extra working sets. Wednesday
Mobility A is performed last (after optional Zone 2 cardio) as one easy round of movement practice. The five-exercise sequence
itself has not been shown to be uniquely superior: cat–cow, frog rock-backs, lateral lunges, and seated good mornings
practice comfortable motion, while bridge leg lifts primarily train trunk–pelvic stability.

Dynamic stretching can improve acute range of motion and may support subsequent dynamic performance, but lasting
flexibility requires repeated training over time. Resistance training through a comfortable range can also improve
range of motion. Post-exercise stretching should not be treated as a recovery method because trials do not show
meaningful improvements in soreness, strength recovery, or performance.

Evidence: [acute stretching review](https://pubmed.ncbi.nlm.nih.gov/26642915/),
[chronic stretching meta-analysis](https://pubmed.ncbi.nlm.nih.gov/37301370/),
[resistance training and range-of-motion meta-analysis](https://pmc.ncbi.nlm.nih.gov/articles/PMC9935664/), and
[post-exercise stretching meta-analysis](https://pubmed.ncbi.nlm.nih.gov/34025459/).

## Weekly rules

- Keep **Sunday** free for rest.
- **Run** on Tuesday, Thursday and Saturday. Keep the long run on Saturday.
- **Monday bicycle HIIT** is optional in Block 1 only. Allow at least 6 hours after lifting. Skip it
  if your legs are heavy, your easy pace suffers or you are increasing another lower-body demand. Wednesday
  easy cardio remains optional after the recovery check.
- **Swim** for technique at easy effort on Saturday only after meeting the recovery criteria and with comfortable shoulders and normal energy.
- Choose comfortable **shoulder** paths. Skip the Friday raise if you feel pinching or painful clicking.
- Track **knee** symptoms during training, later that day and the following morning. Reduce load, range or volume
  when symptoms clearly rise.

## Strength progression

RIR means reps in reserve. With 2 RIR, you could do two more clean reps. For cardio, RPE rates perceived
effort from 0 (rest) to 10 (maximal effort).

- **Working-set effort:** ${STRENGTH_PROGRESSION.effort}
- **Double progression:** ${STRENGTH_PROGRESSION.load}
- **Volume target:** ${STRENGTH_PROGRESSION.volume}
- Use longer accessory rests when one minute causes a large repetition or technique drop; 75–90 seconds is appropriate.
- Do not increase long-run distance, Thursday running intensity, lower-body lifting load, jump volume, and extra cardio
  at the same time. Change one major lower-body stressor at a time.

### Record comparable measurements

- **Completion:** check each set when finished. Only checked sets contribute to exercise, cardio and workout
  totals. Unchecked values stay available for editing.
- **Equipment:** choose the setup you used before entering a set. Each choice replaces the planned exercise
  for that workout and has its own history. For bodyweight sets, enter reps only and leave body weight out.
- **One side at a time:** finish both sides before checking one set. Record reps per arm or leg.
  For alternating hammer curls, 10 left and 10 right is 10 reps. Note any difference between sides.
- **Seated calf raises:** for one shared lever, add the plates on both sides. For two independent levers,
  use the plates on one side. Two 10 kg plates give 20 kg shared or 10 kg per side. Exclude the machine.
- **Dumbbells:** record kg per dumbbell for presses, curls and dumbbell rows. Choose the two-dumbbell
  alternative for split squats with a pair. Progress combines both dumbbells for work only. Two 12.5 kg
  dumbbells for 10 reps give 250 kg × reps. Best set and estimated max use 12.5 kg. For step-downs and
  split squats, work is shown per leg.
- **Other loads:** use the working cable or machine stack reading, the plate load for landmine presses, and total
  barbell/trap-bar load including the bar when its weight is known. If the bar weight is unknown, record plates only
  and note that convention. Keep the same equipment and convention when comparing sessions.
- **History:** older entries are not converted. If equipment or load notation changes, note it and establish a new
  baseline before using previous loads to judge progress.
- **Body measurements:** take several morning weight readings each week under similar conditions. Progress shows
  the last seven days' average and reading count, with a comparison only when both seven-day periods have at least
  three readings. Missing days stay missing. Weight trends do not establish changes in muscle or body fat.
  Measure waist every few weeks in the same way; its latest date is shown separately from the latest weight.
- **Joint response:** record symptoms during training and following-morning recovery. Blank responses stay unknown;
  use the workout note to identify the joint or movement affected. Persistent or worsening symptoms need assessment.

### How the hypertrophy volume is counted

- **Chest:** 15 chest-related working sets, approximately 12–13 fractional sets when each landmine-press set is counted
  as half a chest set. The two weekly cable-fly slots add chest work without adding another heavy press.
- **Back work** starts at 13 sets a week. Count 5 rowing sets, 2 pullover sets and 3 pull-up sets on each of
  the two pull days. Singles and doubles change the count and train skill, so their set totals are a poor
  comparison for muscle growth. Count the three Wednesday face pulls separately. Saturday face pulls are optional.
- **Rectus abdominis:** 3 direct dynamic sets from cable crunches. Friday adds 2 low-fatigue core-stability sets of
  Bird Dog, with supine heel slides or supine bracing as alternatives. These, Pallof presses, and suitcase carries
  are not counted as equivalent rectus-hypertrophy sets.
- Start each newly added chest or abdominal exercise with 2 sets for its first two exposures. Use the full prescription
  only when technique, performance, shoulder/knee response, and following-morning recovery remain stable.

The [volume research](https://pubmed.ncbi.nlm.nih.gov/41343037/) finds diminishing returns as weekly sets rise.
Counting each landmine set as half a chest set is an estimate. Adjust volume to your progress and recovery.

### Visible-abs reality check

Cable crunches provide dynamic abdominal resistance; Friday prioritizes comfortable trunk stability over more crunch volume.
If cable crunches also provoke back or leg symptoms, stop and seek individualized advice.
Abdominal exercises do not selectively remove abdominal fat. Ab visibility also depends on total fat loss and individual fat
distribution, so continue tracking body weight and waist rather than adding more abdominal sets when waist reduction
stalls. The first progression should be more repetitions or load at the target RIR, not more weekly exercises.

### Friday core choices and back symptoms

After suitcase carries and before Mobility B, do Bird Dog for 2 × 5–6 per side with 3–5-second holds.
If supporting your weight on your hands bothers your shoulders, select supine heel slides in Alternatives and do
2 × 6–8 slow slides per side. Choose one movement for the two sets. Supine bracing is also available.
Monday’s Copenhagen planks and Friday’s suitcase carries already challenge the trunk sideways. Tuesday’s cable
crunches train the abdominals and Wednesday’s Pallof presses train control against rotation. Given that workload
and the shoulder tolerance needed for side planks, leave the modified curl-up and side plank out of the weekly plan.
A small [trial in people with chronic low-back pain](https://pubmed.ncbi.nlm.nih.gov/29706690/) found similar
improvements with the Big 3 and conventional exercises.

The prescriptions are conservative starting points, not a treatment plan or proof of reduced disc pressure.
Stop if symptoms worsen or spread down the leg; persistent symptoms need individualized assessment.

References: [NHS heel slides with bracing](https://msk-bexley.nhs.uk/conditions/back-pain/acute-low-back-pain),
[AAOS spine conditioning](https://orthoinfo.aaos.org/globalassets/pdfs/spine-conditioning-program_3-20-25.pdf),
[NHS slipped-disc advice](https://www.nhs.uk/conditions/slipped-disc/).

## Recovery gate for optional sessions

${OPTIONAL_RECOVERY_RULE.copy}

Review both weeks before adding work. A single good night or a partial week cannot establish readiness.
When recovery is limited, skip optional jumps, bike intervals, Wednesday cardio, Saturday swimming, face pulls
and curls. The three-exercise Pull B base remains planned. Sunday stays free. Avoid making up missed work.

## Block 1 and Block 2

### Block 1 — Build to a comfortable 10 km

Stay here until two separate 10 km runs are completed at RPE 4 or below with stable symptoms and normal recovery
the next morning. The web tracker accepts confirmed conversational effort when RPE is missing. Keep easy runs
conversational and follow the 18-stage long-run progression.

### Block 2 — Improve comfortable 10 km speed

Start after Block 1 is achieved. Drop Monday bike intervals. Tuesday adds relaxed strides. Thursday alternates
controlled tempo and intervals after each completed quality session. Saturday stays at 8–10 km easy.
Start with tempo. If you run easy on a tired Thursday, keep the same quality session for the next attempt.

- **Tempo:** 10 min easy; 3 × 6 min at RPE 6–7 with 2 min easy; 5–10 min easy cooldown.
- **Intervals:** 10 min easy; 6 × 2 min at RPE 8 with 2 min easy; 8–10 min easy cooldown.
- **Progression:** ${RUN_QUALITY_PROGRESSION.progression}
- Keep fast running controlled rather than maximal. Repeat the same prescription instead of progressing when form,
  joints, or following-morning recovery are not stable.

## Weekly plan

${days}

## Saturday long-run progression — Block 1

These are performance-and-recovery stages, not fixed calendar weeks. The app groups them as
${LONG_RUN_PHASES.map((phase) => `${phase.name} (${phase.start}–${phase.end})`).join(", ")}.

${LONG_RUNS.map((distance, index) => `- Stage ${index + 1}: ${distance} easy`).join("\n")}

**Before each run**, compare the distance with the longest run you actually completed in the past 30 days.
For example, Stage 9 is 7 km after a 5.2 km cutback. That is about 8% above Stage 7’s 6.5 km if it was recent,
but about 35% above 5.2 km if that is now your longest recent run. In the latter case, choose a shorter outing
and rebuild. If you have no recent runs, start with a short easy run/walk, even below Stage 1.
A [study of 5,205 runners averaging 45.8 years](https://pubmed.ncbi.nlm.nih.gov/40623829/) linked increases
above 10% over the prior 30-day longest run with higher overuse injury rates. This was an association.
Smaller increases carry some risk too.

The web tracker records the stage and checks completed distance, easy effort and next-morning recovery.
Check recent distance yourself, especially after a gap. Repeat or step back if symptoms rise, effort is too high
or recovery is incomplete. Walk breaks are fine. You choose when to advance.

Stages 15 and 17 are the two 10 km qualification opportunities, separated by an 8 km cutback. Block 2 is recommended
only after two qualifying 10 km sessions. The app warns before an early Block 2 switch but leaves the final decision
with the user.

## Pull-up progression — choose by performance

Choose the step that matches your current ability; it is not a calendar-week requirement. In the app, drag or tap the
roadmap to preview a step, then confirm separately before changing the current step. Each qualified session requires
both the performance check—target met with clean technique and at least one rep in reserve—and the following-morning
recovery check. Advance after two qualified sessions; stepping back does not delete past logs.

${pullUpMarkdown()}

## Session response

Log what you know during the workout. The app asks about joints and usual energy when you return for the next daily
check-in; an evening joint update is optional. Existing later-day and following-morning ratings remain in older records.
Missing answers and “Not sure” stay unknown and never qualify an increase.

After saving, use **What should I do next time?** for a guided decision. Confirm technique and, only if it is missing
from your sets, reps in reserve on the hardest set. Easy runs use logged RPE or a conversational-effort question.
Strength and pull-up increases require two successive qualifying sessions at the same difficulty; running stages use
their own targets. Accept **Use this next time** to change a future target, or **Keep my current plan** to repeat.
The app asks for an available load or assistance value when needed and preserves all past workout results.

- **Comfortable:** no meaningful pain or at normal baseline.
- **Mild:** noticeable but stable; movement and technique stayed normal.
- **Adjust:** clearly rising or more noticeable; reduce load, range, or volume next time.
- **Stop:** sharp, limiting, or changed your movement; stop the provoking exercise.
- **Red flag:** swelling, locking, giving way, night pain, or persistent worsening; seek an assessment.

This is informational exercise guidance, not a diagnosis or individualized medical clearance. Stop and seek professional
assessment for persistent or worsening symptoms.

## Recent evidence check

- [ACSM 2026 resistance-training guidance](https://acsm.org/resistance-training-guidelines-update-2026/) supports
  goal-specific loading, multiple weekly sets, and avoiding a requirement to train to failure.
- [2024 proximity-to-failure meta-regression](https://pubmed.ncbi.nlm.nih.gov/38970765/) supports recording RIR while
  acknowledging that the exact hypertrophy relationship remains uncertain.
- [2026 weekly-volume and frequency meta-regressions](https://pubmed.ncbi.nlm.nih.gov/41343037/) found increasing
  hypertrophy with higher fractional weekly set volume, with diminishing returns and substantial individual uncertainty.
- Direct long-term abdominal-hypertrophy evidence is limited. An [abdominal-crunch resistance study](https://pubmed.ncbi.nlm.nih.gov/37621710/)
  supports loading the crunch across conventional resistance-training set structures, while an
  [ultrasound exercise comparison](https://pubmed.ncbi.nlm.nih.gov/38288259/) found greater rectus shortening and
  thickening during crunching than leg-raise variations; neither establishes a unique optimal abdominal program.
- A randomized [abdominal resistance-training trial](https://pubmed.ncbi.nlm.nih.gov/2528028/) improved abdominal
  muscular function but did not reduce abdominal skinfolds or girth, supporting the distinction between building the
  rectus abdominis and losing the fat covering it.
- [2025 training-intensity-distribution meta-analysis](https://pubmed.ncbi.nlm.nih.gov/39888556/) found no universally
  superior intensity distribution, supporting a predominantly easy plan with limited controlled quality work.
- [CDC adult sleep guidance](https://www.cdc.gov/sleep/about/index.html) recommends at least 7 hours for adults aged
  18–60; the optional-session gate applies that threshold conservatively.
`;
}

export async function writeWorkoutPlanMarkdown(workspaceRoot = root) {
  await writeFile(resolve(workspaceRoot, "WORKOUT_PLAN.md"), renderWorkoutPlanMarkdown(), "utf8");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeWorkoutPlanMarkdown();
}
