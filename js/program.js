// Builds a program from the setup answers and applies progressive overload.
// Uses EXERCISES from exercises.js and the weight math in store.js.

const PROGRAM_VERSION = 4; // bump when the program format changes (see migrateProgram)

// Sets, reps, and rest (minutes) for each role in a workout, per goal.
// targetMinutes: days add accessories until they reach this length.
// Evidence notes (see the review in git history / CLAUDE.md):
// - Heavier loads (fewer reps) favor 1RM strength; growth is similar across
//   roughly 6-30 reps when sets are hard. Hence low reps for powerlifting,
//   higher reps for bodybuilding.
// - Rest > 60-90 s between sets helps growth; longer rests suit heavy compounds.
// - More weekly sets -> more growth (diminishing returns), so bodybuilding gets
//   longer days and 4 sets per accessory to reach ~10-20 sets per muscle per week.
const GOAL_SCHEMES = {
  powerlifting: {
    main:      { sets: 5, reps: 3, rest: 4 },
    secondary: { sets: 3, reps: 6, rest: 3 },
    accessory: { sets: 3, min: 8, max: 12, rest: 2 },
    lightAccessory: { min: 12, max: 15 },
    targetMinutes: 60,
  },
  powerbuilding: {
    main:      { sets: 4, reps: 5, rest: 3 },
    secondary: { sets: 3, reps: 8, rest: 2.5 },
    accessory: { sets: 3, min: 8, max: 12, rest: 1.5 },
    lightAccessory: { min: 12, max: 15 },
    targetMinutes: 60,
  },
  bodybuilding: {
    main:      { sets: 4, reps: 8, rest: 2.5 },
    secondary: { sets: 3, reps: 10, rest: 2 },
    accessory: { sets: 4, min: 10, max: 15, rest: 1.5 },
    lightAccessory: { min: 15, max: 20 },
    targetMinutes: 75,
  },
};

// How hard each set should be, as reps left "in the tank" (reps in reserve).
// Growth increases as sets end closer to failure; strength gains are similar
// across a wide range, so main lifts stay a bit further from failure.
const EFFORT = {
  main: "Leave 2–3 reps in the tank",
  secondary: "Leave 1–3 reps in the tank",
  accessory: "Leave 0–2 reps in the tank",
  deload: "Easy: leave 4+ reps in the tank",
};
const PICK_WEIGHT_TIP = "Pick a weight that matches this effort, and adjust after the first set if needed.";

// 4-week blocks. A "week" is one pass through the rotation; it advances when
// the last day of the rotation is finished. See weekPlan() for the numbers.
const BLOCK_WEEKS = [
  { name: "Volume",   note: "More reps at a lighter weight." },
  { name: "Strength", note: "Your standard sets and reps." },
  { name: "Heavy",    note: "Fewer reps at a heavier weight." },
  { name: "Deload",   note: "Half the sets at a lighter weight so you recover. No progression this week." },
];

function currentWeek(program) {
  return program.week || 1;
}

// Deloads: "always" = week 4 of every block; "auto" = skip planned deloads and
// rely on the automatic 10% drop after two missed sessions. Research hasn't shown
// that planned deloads improve results (a full week off reduced strength gains),
// so beginners, who recover quickly, default to "auto".
function deloadMode(program) {
  return program.deloads || (program.experience === "beginner" ? "auto" : "always");
}

function blockLength(program) {
  return deloadMode(program) === "always" ? 4 : 3;
}

function weekAfter(program, week) {
  return (week % blockLength(program)) + 1;
}

// Sets and reps for a role in a block week. Barbell/compound slots change reps;
// accessories keep their rep range. Deload: half the sets (min 2).
// Example (powerbuilding main lift, base 4×5): W1 4×8 · W2 4×5 · W3 5×3 · W4 2×5 at 80%
function weekPlan(role, scheme, week) {
  const base = scheme[role];
  const deload = week === 4;

  if (role === "accessory") return { sets: deload ? 2 : base.sets, deload };
  if (deload) return { sets: Math.max(2, Math.ceil(base.sets / 2)), reps: base.reps, deload };
  // Capped at 10 reps: the 1RM formula used to set weights is less accurate above 10
  if (week === 1) return { sets: base.sets, reps: Math.min(base.reps + 3, 10) };
  if (week === 3) {
    return { sets: base.sets + (base.reps >= 5 ? 1 : 0), reps: Math.max(base.reps - 2, 2) };
  }
  return { sets: base.sets, reps: base.reps };
}

// Workout length. Each day adds accessories (in priority order) until it
// reaches its goal's targetMinutes, without going over TARGET_MINUTES.max.
// Accessories are picked using the standard week (2), so a day's exercises stay
// the same all block; weeks 1-3 land in the target, deload weeks are shorter.
const TARGET_MINUTES = { min: 60, max: 90 };
const WARM_UP_MINUTES = 10;            // includes ramp-up sets
const SETUP_MINUTES = 1.5;             // moving to and setting up each exercise
const SET_MINUTES = { main: 0.75, secondary: 0.5, accessory: 0.5 }; // doing one set

// The training cycle: Legs, Push, Pull, twice, with different exercises each time.
// It's a sequence, not a calendar: train whenever you like and the next workout
// is always the next one in the cycle. Legs come every 3rd workout, so there are
// never 2 leg workouts within 3 sessions.
//
// Balance rules (checked by tests/check-balance.js):
// - Pulling sets >= pressing sets, every pressing day also has pulling, and
//   rear-delt / rotator-cuff work every cycle, to keep shoulders healthy.
// - Quads and hamstrings get similar volume.
// - No pressing on back-to-back workouts; never 2 leg workouts within 3.
// - Every workout takes 60-90 minutes.
// - Accessories are in priority order, and a day uses as many as fit its time.
//
// Variety:
// - A list like ["leg_curl", "seated_leg_curl"] rotates each block: block 1 uses
//   the first, block 2 the second, block 3 the first again. Main lifts never
//   change, so strength progress stays comparable. All options share a pattern.
//   Powerlifting also keeps secondary lifts fixed: they're practice for the main
//   lifts, and frequent changes to skill lifts can slow strength gains.
//   (Kassiano 2022: planned, anatomy-based variation helps; random variation hurts.)
// - B days ("light") use a higher accessory rep range than A days, so each
//   muscle gets one heavier and one lighter session per cycle.
// - No exercise appears twice in a cycle (before equipment swaps).
const ROTATION = [
  { name: "Legs A", focus: "lower", main: "squat",
    secondary: [["romanian_deadlift", "db_rdl"]],
    accessories: [["db_split_squat", "db_walking_lunge"], ["leg_curl", "seated_leg_curl"], "leg_extension",
                  ["calf_raise", "seated_calf_raise"], ["hanging_leg_raise", "ab_wheel"]] },
  { name: "Push A", focus: "upper", main: "bench",
    secondary: [["incline_bench", "db_incline_press"]],
    accessories: ["face_pull", ["cable_chest_fly", "db_fly"], ["triceps_pushdown", "overhead_cable_extension"],
                  ["cable_lateral_raise", "lateral_raise"], "cable_y_raise"] },
  { name: "Pull A", focus: "upper", main: null,
    secondary: [["chest_supported_row", "db_row"], ["lat_pulldown", "close_grip_pulldown"]],
    accessories: ["db_rear_delt_fly", ["db_curl", "incline_db_curl"], "straight_arm_pulldown",
                  ["db_hammer_curl", "cable_curl"], "cable_crunch", ["db_shrug", "cable_shrug"]] },
  { name: "Legs B", focus: "lower", main: "deadlift", light: true,
    secondary: [["front_squat", "hack_squat"]],
    accessories: ["leg_press", ["seated_leg_curl", "leg_curl"], "back_extension",
                  ["seated_calf_raise", "calf_raise"], ["ab_wheel", "hanging_leg_raise"]] },
  { name: "Push B", focus: "upper", main: "ohp", light: true,
    secondary: [["paused_bench", "db_bench"]], // a 2nd bench session each cycle (regular grip, easier on wrists)
    accessories: ["reverse_pec_deck", ["lateral_raise", "cable_lateral_raise"], ["overhead_cable_extension", "triceps_pushdown"],
                  ["db_fly", "cable_chest_fly"], "db_external_rotation"] },
  { name: "Pull B", focus: "upper", main: null, light: true,
    secondary: [["barbell_row", "cable_row"], ["close_grip_pulldown", "lat_pulldown"]],
    accessories: ["cable_external_rotation", ["incline_db_curl", "db_curl"], "db_pullover",
                  ["cable_curl", "db_hammer_curl"], "pallof_press", ["cable_shrug", "db_shrug"]] },
];

// Slot id (the first option) -> its rotating options
const VARIATIONS = {};
const SECONDARY_SLOTS = new Set();
for (const day of ROTATION) {
  for (const item of [...day.secondary, ...day.accessories]) {
    if (Array.isArray(item)) VARIATIONS[item[0]] = item;
  }
  for (const item of day.secondary) SECONDARY_SLOTS.add(Array.isArray(item) ? item[0] : item);
}
const slotId = (item) => (Array.isArray(item) ? item[0] : item);

function getSplit() {
  return ROTATION;
}

// Upgrade a program saved by an older version. Returns null if it can't be.
function migrateProgram(program) {
  if (program.version === 2) {
    // v2 stored a copy of the split; v3 looks it up from SPLITS by day count
    program.days = program.split.length;
    delete program.split;
    program.version = 3;
  }
  if (program.version === 3) {
    // v3 had 3-, 4-, and 5-day splits; v4 has one Legs/Push/Pull cycle with
    // rotating variations. Lift weights and swaps carry over by exercise id.
    delete program.days;
    program.nextDay = 0;
    program.block = 1;
    for (const id of Object.keys(program.swaps || {})) program.swaps[id] = true;
    program.version = 4;
  }
  return program.version === PROGRAM_VERSION ? program : null;
}

// Easier on the shoulders: dumbbells and a neutral grip let the joint move naturally
// (these slots switch to their dumbbell alt)
const SHOULDER_FRIENDLY_SLOTS = ["bench", "incline_bench", "ohp"];

const WARM_UPS = {
  upper: "Shoulders first: band pull-aparts 2×15, band external rotations 2×15, arm circles. Then 2–3 lighter ramp-up sets of your first lift.",
  lower: "5 min easy bike or walk, bodyweight squats, leg swings, hip circles. Then 2–3 lighter ramp-up sets of your first lift.",
  full: "5 min easy cardio, band pull-aparts 2×15, band external rotations 2×15, bodyweight squats. Then 2–3 lighter ramp-up sets.",
};

// answers: { goal, experience, days, equipment, shoulders,
//            maxes: { squat: { weightKg, reps } | null, ... } }
function createProgram(answers, unit) {
  const split = ROTATION;
  const scheme = GOAL_SCHEMES[answers.goal];

  // Estimated 1RM for each main lift, from the heavy set entered in setup
  const startMaxes = {};
  for (const id of MAIN_LIFTS) {
    const set = answers.maxes[id];
    startMaxes[id] = set ? estimate1RM(set.weightKg, set.reps) : null;
  }

  // Swaps: slot id -> true means "use the exercise's alt" (when it has one)
  // "dumbbells": every slot
  // "mixed": barbell main lifts, dumbbell compound variations (secondary slots)
  const swaps = {};
  for (const day of split) {
    for (const slot of allSlots(day)) {
      const swap = answers.equipment === "dumbbells" ||
                   (answers.equipment === "mixed" && slot.role === "secondary");
      if (swap) swaps[slot.slotId] = true;
    }
  }
  if (answers.shoulders === "yes") {
    for (const id of SHOULDER_FRIENDLY_SLOTS) swaps[id] = true;
  }

  const program = {
    version: PROGRAM_VERSION,
    goal: answers.goal,
    experience: answers.experience,
    deloads: answers.experience === "beginner" ? "auto" : "always", // changeable in Settings
    swaps,
    startMaxes,
    lifts: {}, // exercise id -> { weightKg, reps, fails }
    nextDay: 0,
    block: 1, // counts blocks; picks each slot's variation
    createdAt: new Date().toISOString(),
  };

  // Set starting weights for everything in the program
  for (const day of split) {
    for (const slot of daySlots(day, scheme)) liftState(program, slot, unit);
  }
  return program;
}

// Every exercise a day could include, each with its role: main, secondary, or accessory
function allSlots(day) {
  return [
    ...(day.main ? [{ slotId: day.main, role: "main" }] : []),
    ...day.secondary.map((item) => ({ slotId: slotId(item), role: "secondary" })),
    ...day.accessories.map((item) => ({ slotId: slotId(item), role: "accessory", light: Boolean(day.light) })),
  ];
}

// The exercises a day actually uses: main and secondary lifts, then accessories
// in priority order until the workout reaches the target length.
// Example (powerlifting): 10 warm-up + 21 squat + 9 RDL = 40 min -> add 3 accessories -> 61 min.
function daySlots(day, scheme) {
  const slots = allSlots(day).filter((slot) => slot.role !== "accessory");
  let minutes = workoutMinutes(slots, scheme);

  for (const slot of allSlots(day).filter((s) => s.role === "accessory")) {
    const extra = exerciseMinutes(slot.role, scheme);
    if (minutes >= scheme.targetMinutes || minutes + extra > TARGET_MINUTES.max) break;
    slots.push(slot);
    minutes += extra;
  }
  return slots;
}

// Estimated minutes for one exercise: its sets, the rest between them, and setup.
// Example (powerlifting squat): 5 sets × 0.75 + 4 rests × 4 + 1.5 setup = 21.25 min.
function exerciseMinutes(role, scheme, week = 2) {
  const sets = weekPlan(role, scheme, week).sets;
  const rest = scheme[role].rest;
  return sets * SET_MINUTES[role] + (sets - 1) * rest + SETUP_MINUTES;
}

function workoutMinutes(slots, scheme, week = 2) {
  return slots.reduce((total, slot) => total + exerciseMinutes(slot.role, scheme, week), WARM_UP_MINUTES);
}

// The variation a slot uses this block, before any swap.
// Example: ["leg_curl", "seated_leg_curl"] -> block 1 Lying, block 2 Seated, block 3 Lying.
function slotVariant(program, id) {
  if (program.goal === "powerlifting" && SECONDARY_SLOTS.has(id)) return id;
  const options = VARIATIONS[id] || [id];
  return options[((program.block || 1) - 1) % options.length];
}

// The exercise used for a slot: its variation, or that variation's alt if swapped
function resolveExercise(program, id) {
  const variant = slotVariant(program, id);
  const alt = EXERCISES[variant].alt;
  return (program.swaps || {})[id] && alt ? alt : variant;
}

// Rep range for double progression. Compound slots: target reps to +4.
// Accessories on light (B) days use the higher lightAccessory range.
function repRange(role, scheme, light = false) {
  if (role === "accessory") {
    const range = light ? scheme.lightAccessory : scheme.accessory;
    return [range.min, range.max];
  }
  return [scheme[role].reps, scheme[role].reps + 4];
}

// Where an exercise's progress is saved. Light-day accessories are tracked apart,
// since the same exercise needs a lighter weight for higher reps.
function liftKey(id, slot) {
  return slot.light && slot.role === "accessory" ? `${id}@light` : id;
}

function isLinear(id) {
  return EXERCISES[id].equipment === "barbell";
}

// Progress for an exercise, created the first time it's used
function liftState(program, slot, unit) {
  const id = resolveExercise(program, slot.slotId);
  const key = liftKey(id, slot);
  if (!program.lifts[key]) {
    program.lifts[key] = startingState(id, slot, program, unit);
  }
  return program.lifts[key];
}

function startingState(id, slot, program, unit) {
  const exercise = EXERCISES[id];
  const reps = repRange(slot.role, GOAL_SCHEMES[program.goal], slot.light)[0];

  const parentMax = exercise.parent && program.startMaxes[exercise.parent];
  const oneRepMax = MAIN_LIFTS.includes(id)
    ? program.startMaxes[id]
    : parentMax && parentMax * exercise.ratio;

  // Start at 90% of what you could do for these reps, to leave room to progress.
  // No estimate -> 0, meaning "pick a weight" (barbells start at the empty bar).
  let weightKg = oneRepMax ? roundToPlate(weightForReps(oneRepMax, reps) * 0.9, unit) : 0;
  if (exercise.equipment === "barbell") weightKg = Math.max(weightKg, barWeight(unit));

  return { weightKg, reps, fails: 0 };
}

function barWeight(unit) {
  return unit === "lb" ? 45 * KG_PER_LB : 20;
}

// Today's workout: the next day in the rotation
function buildSession(program, unit) {
  return buildDay(program, program.nextDay, unit);
}

// Any day of the rotation in a given block week (used by the Week tab too)
function buildDay(program, dayIndex, unit, week = currentWeek(program)) {
  const day = getSplit(program)[dayIndex];
  const scheme = GOAL_SCHEMES[program.goal];
  const slots = daySlots(day, scheme);

  return {
    dayIndex,
    dayName: day.name,
    week,
    warmUp: WARM_UPS[day.focus],
    minutes: Math.round(workoutMinutes(slots, scheme, week) / 5) * 5, // shown as "≈ 65 min"
    exercises: slots.map((slot) => buildExercise(program, slot, unit, week)),
  };
}

function buildExercise(program, slot, unit, week = currentWeek(program)) {
  const id = resolveExercise(program, slot.slotId);
  const exercise = EXERCISES[id];
  const scheme = GOAL_SCHEMES[program.goal];
  const state = liftState(program, slot, unit);
  const linear = isLinear(id);
  const range = repRange(slot.role, scheme, slot.light);
  const plan = weekPlan(slot.role, scheme, week);

  // Barbell lifts: the stored weight is for the standard reps (week 2). Other weeks
  // convert it through estimated 1RM. Example: 225 × 5 -> week 1 (8 reps) 205, week 3 (3 reps) 240.
  let targetReps;
  let plannedKg = state.weightKg;
  if (linear) {
    const baseReps = scheme[slot.role].reps;
    targetReps = plan.reps;
    plannedKg = plan.deload
      ? state.weightKg * 0.8
      : weightForReps(estimate1RM(state.weightKg, baseReps), plan.reps);
    plannedKg = Math.max(roundToPlate(plannedKg, unit), barWeight(unit));
  } else {
    targetReps = plan.deload ? range[0] : Math.min(Math.max(state.reps, range[0]), range[1]);
  }

  return {
    id,
    slotId: slot.slotId,
    role: slot.role,
    light: Boolean(slot.light),
    liftKey: liftKey(id, slot),
    name: exercise.name,
    linear,
    baseReps: linear ? scheme[slot.role].reps : null,
    deload: Boolean(plan.deload),
    bodyweight: exercise.equipment === "bodyweight",
    perHand: Boolean(exercise.perHand),
    plannedKg,
    weightKg: plannedKg,                    // what the user actually lifts
    targetReps,
    effort: plan.deload ? EFFORT.deload : EFFORT[slot.role],
    tip: !plannedKg && exercise.equipment !== "bodyweight" ? PICK_WEIGHT_TIP : "",
    rest: scheme[slot.role].rest,           // minutes between sets
    repRange: linear ? null : range,
    weights: Array(plan.sets).fill(plannedKg), // weight of each set (editable)
    reps: Array(plan.sets).fill(targetReps), // reps done per set (editable)
    done: Array(plan.sets).fill(false),      // sets checked off (shown green)
  };
}

// Weight of each set. Workouts saved before per-set weights used one weight for all sets.
function setWeights(exercise) {
  return exercise.weights || exercise.reps.map(() => exercise.weightKg);
}

// Did every set hit the target reps at the working weight? The working weight is the
// "all sets" weight, or higher if every set was heavier. A lighter set counts as a miss.
// Example: target 185 × 5. 185×5, 185×5, 175×5 -> missed, so 185 is repeated.
function judgeSets(exercise) {
  const weights = setWeights(exercise);
  const workingKg = Math.max(exercise.weightKg, Math.min(...weights));
  const hitAll = exercise.reps.every((r, set) => r >= exercise.targetReps && weights[set] >= workingKg - 0.01);
  return { workingKg, hitAll };
}

// Best estimated 1RM among the sets of a logged exercise
function bestSet1RM(exercise) {
  const weights = setWeights(exercise);
  return Math.max(0, ...exercise.reps.map((r, set) => (r > 0 ? estimate1RM(weights[set], r) : 0)));
}

// Switch a session exercise to its alternative, or back. Remembered for future workouts.
function swapExercise(program, session, index, unit) {
  const current = session.exercises[index];
  if (!EXERCISES[slotVariant(program, current.slotId)].alt) return;

  program.swaps = program.swaps || {};
  if (program.swaps[current.slotId]) {
    delete program.swaps[current.slotId];
  } else {
    program.swaps[current.slotId] = true;
  }
  const slot = { slotId: current.slotId, role: current.role, light: current.light };
  session.exercises[index] = buildExercise(program, slot, unit, session.week);
}

// Applies progressive overload (not in a deload week), moves to the next day,
// starts the next block week after the last day, and returns a history entry
function finishSession(program, session, unit) {
  const deload = session.week === 4;

  if (!deload) {
    for (const exercise of session.exercises) {
      const state = program.lifts[exercise.liftKey || exercise.id];
      if (exercise.linear) {
        progressLinear(state, exercise, program.experience, unit);
      } else {
        progressDouble(state, exercise, unit);
      }
    }
  }

  program.nextDay = (program.nextDay + 1) % getSplit(program).length;
  if (program.nextDay === 0) {
    program.week = weekAfter(program, currentWeek(program));
    if (program.week === 1) program.block = (program.block || 1) + 1; // new block: new variations
  }

  return {
    id: Date.now(),
    date: new Date().toISOString(),
    dayName: session.dayName,
    week: session.week,
    exercises: session.exercises.map((e) => ({
      id: e.id,
      name: e.name,
      weightKg: e.weightKg,
      weights: setWeights(e),
      perHand: e.perHand,
      reps: e.reps,
      targetReps: e.targetReps,
    })),
  };
}

// Barbell lifts: hit every set -> add weight. Miss twice in a row -> drop 10%.
// Works on the standard-week weight, so it applies to all block weeks.
// Example (beginner, lb): squat base 225 × 5 hit -> base 235 (week 3 then plans 250 × 3).
function progressLinear(state, exercise, experience, unit) {
  const { workingKg, hitAll } = judgeSets(exercise);

  // If the weight was changed from the plan, convert it back to the standard reps
  let base = state.weightKg;
  if (!exercise.baseReps) {
    base = workingKg; // workout saved before blocks existed
  } else if (workingKg !== exercise.plannedKg) {
    base = weightForReps(estimate1RM(workingKg, exercise.targetReps), exercise.baseReps);
  }

  if (hitAll) {
    state.weightKg = base + linearIncrement(exercise.id, experience, unit);
    state.fails = 0;
  } else {
    state.fails += 1;
    state.weightKg = base;
    if (state.fails >= 2) {
      state.weightKg = base * 0.9;
      state.fails = 0;
    }
  }

  state.weightKg = Math.max(roundToPlate(state.weightKg, unit), barWeight(unit));
}

// Beginners add 10 lb / 5 kg to lower-body lifts; everything else 5 lb / 2.5 kg
function linearIncrement(id, experience, unit) {
  const bigJump = EXERCISES[id].lower && experience === "beginner";
  if (unit === "lb") return (bigJump ? 10 : 5) * KG_PER_LB;
  return bigJump ? 5 : 2.5;
}

// Everything else, double progression: hit the rep target on every set -> +1 rep.
// At the top of the range -> add weight and go back to the bottom.
// Example (8–12): 50 lb × 12,12,12 -> next time 55 lb × 8.
function progressDouble(state, exercise, unit) {
  const [min, max] = exercise.repRange;
  const { workingKg, hitAll } = judgeSets(exercise);
  state.weightKg = workingKg;
  state.reps = exercise.targetReps;
  if (!hitAll) return;

  if (exercise.targetReps < max) {
    state.reps = exercise.targetReps + 1;
  } else if (!exercise.bodyweight && workingKg > 0) {
    state.weightKg = roundToPlate(workingKg + toKg(unit === "lb" ? 5 : 2.5, unit), unit);
    state.reps = min;
  }
}
