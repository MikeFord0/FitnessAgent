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

// Every exercise referenced exists, and every swap keeps the movement pattern
const referenced = new Set(Object.values(SPLITS).flat().flatMap((d) => [d.main, ...d.secondary, ...d.accessories]));
Object.entries(SHOULDER_FRIENDLY_SWAPS).flat().forEach((id) => referenced.add(id));
for (const id of referenced) {
  if (id) check(EXERCISES[id], `Unknown exercise: ${id}`);
}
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
  leg_press: { quads: 1, glutes: 0.5 }, leg_extension: { quads: 1 },
  deadlift: { glutes: 1, hams: 0.5, back: 0.5 }, romanian_deadlift: { hams: 1, glutes: 0.5 }, db_rdl: { hams: 1, glutes: 0.5 },
  leg_curl: { hams: 1 }, back_extension: { hams: 0.5, glutes: 0.5 },
  bench: { chest: 1, triceps: 0.5, shoulders: 0.5 }, db_bench: { chest: 1, triceps: 0.5, shoulders: 0.5 },
  incline_bench: { chest: 1, triceps: 0.5, shoulders: 0.5 }, db_incline_press: { chest: 1, triceps: 0.5, shoulders: 0.5 },
  cable_chest_fly: { chest: 1 }, db_fly: { chest: 1 },
  ohp: { shoulders: 1, triceps: 0.5 }, db_shoulder_press: { shoulders: 1, triceps: 0.5 },
  barbell_row: { back: 1, biceps: 0.5 }, db_row: { back: 1, biceps: 0.5 },
  chest_supported_row: { back: 1, biceps: 0.5 }, cable_row: { back: 1, biceps: 0.5 }, lat_pulldown: { back: 1, biceps: 0.5 },
  face_pull: { "rear delts": 1 }, db_rear_delt_fly: { "rear delts": 1 },
  cable_external_rotation: { "rotator cuff": 1 }, db_external_rotation: { "rotator cuff": 1 },
  lateral_raise: { shoulders: 1 }, db_curl: { biceps: 1 }, db_hammer_curl: { biceps: 1 },
  triceps_pushdown: { triceps: 1 }, db_overhead_extension: { triceps: 1 }, calf_raise: { calves: 1 },
  hanging_leg_raise: { core: 1 }, cable_crunch: { core: 1 },
};
for (const id of Object.keys(EXERCISES)) check(MUSCLES[id], `${id}: add it to MUSCLES in this file`);

// Bodybuilding: at least 10 weekly sets for each major muscle, where most of the
// growth from extra volume is found in the research
const MAJOR_MUSCLES = ["chest", "back", "quads", "hams"];
const MIN_HYPERTROPHY_SETS = 10;

const VARIANTS = {
  barbell: { equipment: "barbell", shoulders: "no" },
  mixed: { equipment: "mixed", shoulders: "no" },
  dumbbells: { equipment: "dumbbells", shoulders: "no" },
  shoulders: { equipment: "barbell", shoulders: "yes" },
};

for (const goal of Object.keys(GOAL_SCHEMES)) {
  for (const days of [3, 4, 5]) {
    for (const [variant, options] of Object.entries(VARIANTS)) {
      const label = `${goal}/${days}-day/${variant}`;
      const program = createProgram({ goal, experience: "beginner", days, maxes: {}, ...options }, "lb");
      const scheme = GOAL_SCHEMES[goal];
      const sets = {};       // by movement pattern
      const muscleSets = {}; // by muscle (fractional)
      const dayInfo = [];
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
        check(!presses || pulls, `${label} ${day.name}: pressing without any pulling`);
        dayInfo.push({ presses, lowerMain: Boolean(day.main && EXERCISES[day.main].lower) });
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

      // Back-to-back days (the rotation wraps around). 3-day is every other day.
      if (days >= 4) {
        dayInfo.forEach((today, i) => {
          const next = dayInfo[(i + 1) % dayInfo.length];
          const names = `${getSplit(program)[i].name} -> ${getSplit(program)[(i + 1) % days].name}`;
          check(!(today.lowerMain && next.lowerMain), `${label}: heavy lower body two days in a row (${names})`);
          check(!(today.presses && next.presses), `${label}: pressing two days in a row (${names})`);
        });
      }

      if (variant === "barbell") rows.push({ program: `${goal} ${days}-day`, "pull:push": `${pull}:${push}`, "quad:ham": `${quad}:${ham}`, "weeks 1-3 min": allMinutes.join(" / "), ...Object.fromEntries(MAJOR_MUSCLES.map((m) => [m, muscleSets[m] || 0])) });
    }
  }
}

console.table(rows);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n- ` + problems.join("\n- "));
  process.exit(1);
}
console.log("\nAll programs balanced ✓");
