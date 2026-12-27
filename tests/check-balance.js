// Checks that every program FitnessAgent can create is balanced.
// Run from the project folder:  node tests/check-balance.js
// Exits with an error if any rule is broken.

const fs = require("fs");
const path = require("path");
const vm = require("vm");

// Load the app's code the way the browser does (shared global scope)
for (const file of ["store.js", "exercises.js", "program.js"]) {
  const code = fs.readFileSync(path.join(__dirname, "..", "js", file), "utf8");
  vm.runInThisContext(code, { filename: file });
}

const PUSH = ["push-h", "push-v"];
const PULL = ["pull-h", "pull-v", "rear-delt"];
const problems = [];
const rows = [];

function check(ok, message) {
  if (!ok) problems.push(message);
}

// Every exercise referenced exists, every swap keeps the movement pattern,
// and every rotating variation keeps the slot's pattern
const referenced = new Set(ROTATION.flatMap((d) => [d.main, ...d.secondary.flat(), ...d.accessories.flat()]));
SHOULDER_FRIENDLY_SLOTS.forEach((id) => referenced.add(id));
for (const id of referenced) {
  if (id) check(EXERCISES[id], `Unknown exercise: ${id}`);
}
for (const [id, options] of Object.entries(VARIATIONS)) {
  for (const option of options) {
    check(EXERCISES[option] && EXERCISES[option].pattern === EXERCISES[id].pattern,
      `${id}: variation ${option} has a different pattern`);
  }
}
const powerliftingSecondaries = {}; // block -> secondary lifts, which must not rotate
const BLOCKS = Math.max(...Object.values(VARIATIONS).map((options) => options.length));
for (const [id, exercise] of Object.entries(EXERCISES)) {
  if (!exercise.alt) continue;
  const alt = EXERCISES[exercise.alt];
  check(alt, `${id}: unknown alt ${exercise.alt}`);
  check(alt && alt.pattern === exercise.pattern, `${id}: alt ${exercise.alt} has a different pattern`);
}

// Muscles each exercise trains, as fractional sets: 1 = main muscle, 0.5 = assisting.
// This is how weekly-volume research counts sets. Every exercise must be listed.
const MUSCLES = {
  squat: { quads: 1, glutes: 0.5 }, front_squat: { quads: 1, glutes: 0.5 }, goblet_squat: { quads: 1, glutes: 0.5 },
  db_split_squat: { quads: 1, glutes: 0.5 }, db_walking_lunge: { quads: 1, glutes: 0.5 },
  leg_press: { quads: 1, glutes: 0.5 }, hack_squat: { quads: 1, glutes: 0.5 }, leg_extension: { quads: 1 },
  deadlift: { glutes: 1, hams: 0.5, back: 0.5 }, romanian_deadlift: { hams: 1, glutes: 0.5 }, db_rdl: { hams: 1, glutes: 0.5 },
  leg_curl: { hams: 1 }, seated_leg_curl: { hams: 1 }, back_extension: { hams: 0.5, glutes: 0.5 },
  bench: { chest: 1, triceps: 0.5, shoulders: 0.5 }, db_bench: { chest: 1, triceps: 0.5, shoulders: 0.5 },
  incline_bench: { chest: 1, triceps: 0.5, shoulders: 0.5 }, db_incline_press: { chest: 1, triceps: 0.5, shoulders: 0.5 },
  cable_chest_fly: { chest: 1 }, db_fly: { chest: 1 }, close_grip_bench: { chest: 1, triceps: 0.5, shoulders: 0.5 },
  ohp: { shoulders: 1, triceps: 0.5 }, db_shoulder_press: { shoulders: 1, triceps: 0.5 },
  barbell_row: { back: 1, biceps: 0.5 }, db_row: { back: 1, biceps: 0.5 },
  chest_supported_row: { back: 1, biceps: 0.5 }, cable_row: { back: 1, biceps: 0.5 }, lat_pulldown: { back: 1, biceps: 0.5 },
  close_grip_pulldown: { back: 1, biceps: 0.5 }, straight_arm_pulldown: { back: 1 }, db_pullover: { back: 1 },
  face_pull: { "rear delts": 1 }, db_rear_delt_fly: { "rear delts": 1 }, reverse_pec_deck: { "rear delts": 1 },
  cable_external_rotation: { "rotator cuff": 1 }, db_external_rotation: { "rotator cuff": 1 },
  lateral_raise: { shoulders: 1 }, cable_lateral_raise: { shoulders: 1 },
  db_curl: { biceps: 1 }, db_hammer_curl: { biceps: 1 }, incline_db_curl: { biceps: 1 }, cable_curl: { biceps: 1 },
  triceps_pushdown: { triceps: 1 }, db_overhead_extension: { triceps: 1 }, overhead_cable_extension: { triceps: 1 },
  calf_raise: { calves: 1 }, seated_calf_raise: { calves: 1 },
  hanging_leg_raise: { core: 1 }, cable_crunch: { core: 1 }, ab_wheel: { core: 1 }, pallof_press: { core: 1 },
  db_shrug: { traps: 1 }, cable_shrug: { traps: 1 }, cable_y_raise: { "rear delts": 0.5, traps: 0.5 },
};
for (const id of Object.keys(EXERCISES)) check(MUSCLES[id], `${id}: add it to MUSCLES in this file`);

// Bodybuilding: at least 10 weekly sets for each major muscle, where most of the
// growth from extra volume is found in the research. The cycle is 6 workouts, so
// at 4 workouts a week that's 15 sets per cycle (10 × 6/4).
const MAJOR_MUSCLES = ["chest", "back", "quads", "hams"];
const MIN_HYPERTROPHY_SETS = 15;

const VARIANTS = {
  barbell: { equipment: "barbell", shoulders: "no" },
  mixed: { equipment: "mixed", shoulders: "no" },
  dumbbells: { equipment: "dumbbells", shoulders: "no" },
  shoulders: { equipment: "barbell", shoulders: "yes" },
};

for (const goal of Object.keys(GOAL_SCHEMES)) {
  for (let block = 1; block <= BLOCKS; block++) {
    for (const [variant, options] of Object.entries(VARIANTS)) {
      const label = `${goal}/block ${block}/${variant}`;
      const program = createProgram({ goal, experience: "beginner", maxes: {}, ...options }, "lb");
      program.block = block;
      const scheme = GOAL_SCHEMES[goal];
      const sets = {};       // by movement pattern
      const muscleSets = {}; // by muscle (fractional)
      const dayInfo = [];
      const cycleIds = [];
      const allMinutes = [];

      for (const day of getSplit(program)) {
        const slots = daySlots(day, scheme);
        const ids = slots.map((s) => resolveExercise(program, s.slotId));
        const patterns = ids.map((id) => EXERCISES[id].pattern);

        slots.forEach((slot, i) => {
          sets[patterns[i]] = (sets[patterns[i]] || 0) + scheme[slot.role].sets;
          for (const [muscle, share] of Object.entries(MUSCLES[ids[i]] || {})) {
            muscleSets[muscle] = (muscleSets[muscle] || 0) + share * scheme[slot.role].sets;
          }
        });

        const presses = patterns.some((p) => PUSH.includes(p));
        const pulls = patterns.some((p) => PULL.includes(p));
        // Weeks 1-3 of a block: 60-90 min. Deload (week 4) is shorter on purpose, but never over 90.
        for (let week = 1; week <= 4; week++) {
          const minutes = workoutMinutes(slots, scheme, week);
          const tooShort = week < 4 && minutes < TARGET_MINUTES.min;
          check(!tooShort && minutes <= TARGET_MINUTES.max,
            `${label} ${day.name} week ${week}: ${Math.round(minutes)} min, outside the target`);
        }
        allMinutes.push(`${Math.round(workoutMinutes(slots, scheme, 1))}-${Math.round(workoutMinutes(slots, scheme, 3))}`);

        check(new Set(ids).size === ids.length, `${label} ${day.name}: same exercise twice`);
        if (variant === "barbell") cycleIds.push(...ids);
        if (goal === "powerlifting" && variant === "barbell") {
          (powerliftingSecondaries[block] = powerliftingSecondaries[block] || [])
            .push(...ids.filter((id, i) => slots[i].role === "secondary"));
        }
        check(!presses || pulls, `${label} ${day.name}: pressing without any pulling`);
        dayInfo.push({ presses, legs: day.focus === "lower" });
      }

      const sum = (list) => list.reduce((total, p) => total + (sets[p] || 0), 0);
      const push = sum(PUSH);
      const pull = sum(PULL);
      const quad = sets.quad || 0;
      const ham = sets.ham || 0;

      check(pull >= push, `${label}: ${pull} pulling sets < ${push} pressing sets`);
      check((sets["rear-delt"] || 0) >= 6, `${label}: under 6 weekly sets of rear-delt/rotator-cuff work`);
      check(ham >= quad * 0.67 && quad >= ham * 0.67, `${label}: quads ${quad} vs hamstrings ${ham} sets`);

      if (goal === "bodybuilding") {
        for (const muscle of MAJOR_MUSCLES) {
          check((muscleSets[muscle] || 0) >= MIN_HYPERTROPHY_SETS,
            `${label}: ${muscle} gets ${muscleSets[muscle] || 0} weekly sets, under ${MIN_HYPERTROPHY_SETS}`);
        }
      }

      // Sequence (the cycle wraps around): never 2 leg workouts within 3, no pressing twice in a row
      const n = dayInfo.length;
      dayInfo.forEach((today, i) => {
        const next = dayInfo[(i + 1) % n];
        const afterNext = dayInfo[(i + 2) % n];
        const name = (k) => ROTATION[k % n].name;
        check(!(today.legs && (next.legs || afterNext.legs)), `${label}: 2 leg workouts within 3 (from ${name(i)})`);
        check(!(today.presses && next.presses), `${label}: pressing twice in a row (${name(i)} -> ${name(i + 1)})`);
      });

      // Variety: no exercise twice in a cycle (before equipment swaps)
      const repeats = cycleIds.filter((id, i) => cycleIds.indexOf(id) !== i);
      check(repeats.length === 0, `${label}: used twice in a cycle: ${repeats.join(", ")}`);

      if (variant === "barbell") rows.push({ program: `${goal} block ${block}`, "pull:push": `${pull}:${push}`, "quad:ham": `${quad}:${ham}`, "weeks 1-3 min": allMinutes.join(" / "), ...Object.fromEntries(MAJOR_MUSCLES.map((m) => [m, muscleSets[m] || 0])) });
    }
  }
}

const blockLists = Object.values(powerliftingSecondaries).map((ids) => ids.join(","));
check(new Set(blockLists).size === 1, "powerlifting: secondary lifts change between blocks");

console.table(rows);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n- ` + problems.join("\n- "));
  process.exit(1);
}
console.log("\nAll programs balanced ✓");
