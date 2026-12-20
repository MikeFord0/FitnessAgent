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
      const sets = {};
      const dayInfo = [];
      const allMinutes = [];

      for (const day of getSplit(program)) {
        const slots = daySlots(day, scheme);
        const ids = slots.map((s) => resolveExercise(program, s.slotId));
        const patterns = ids.map((id) => EXERCISES[id].pattern);

        slots.forEach((slot, i) => {
          sets[patterns[i]] = (sets[patterns[i]] || 0) + scheme[slot.role].sets;
        });

        const presses = patterns.some((p) => PUSH.includes(p));
        const pulls = patterns.some((p) => PULL.includes(p));
        const minutes = workoutMinutes(slots, scheme);
        check(minutes >= TARGET_MINUTES.min && minutes <= TARGET_MINUTES.max,
          `${label} ${day.name}: ${Math.round(minutes)} min, outside ${TARGET_MINUTES.min}-${TARGET_MINUTES.max}`);
        allMinutes.push(minutes);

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

      // Back-to-back days (the rotation wraps around). 3-day is every other day.
      if (days >= 4) {
        dayInfo.forEach((today, i) => {
          const next = dayInfo[(i + 1) % dayInfo.length];
          const names = `${getSplit(program)[i].name} -> ${getSplit(program)[(i + 1) % days].name}`;
          check(!(today.lowerMain && next.lowerMain), `${label}: heavy lower body two days in a row (${names})`);
          check(!(today.presses && next.presses), `${label}: pressing two days in a row (${names})`);
        });
      }

      if (variant === "barbell") rows.push({ program: `${goal} ${days}-day`, "pull:push": `${pull}:${push}`, "quad:ham": `${quad}:${ham}`, "rear-delt": sets["rear-delt"] || 0, minutes: allMinutes.map(Math.round).join(" / ") });
    }
  }
}

console.table(rows);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n- ` + problems.join("\n- "));
  process.exit(1);
}
console.log("\nAll programs balanced ✓");
