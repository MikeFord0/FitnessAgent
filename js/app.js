// ----- App state -----
let unit = store.load("unit", "lb");        // display unit: "lb" or "kg"
let program = store.load("program", null);  // see createProgram() in program.js
let history = store.load("history", []);    // finished sessions, newest first
let session = store.load("session", null);  // today's workout, saved as you type

// ----- Helpers -----
function formatWeight(kg, perHand) {
  return `${displayWeight(kg, unit)} ${unit}${perHand ? " each" : ""}`;
}

// A logged exercise's sets: "185 lb × 5, 5, 5", or per set when weights differ:
// "185×5, 185×5, 175×5 lb"
function formatSets(exercise) {
  const weights = setWeights(exercise);
  if (!weights.some((w) => w > 0)) return exercise.reps.join(", ");
  if (weights.every((w) => w === weights[0])) {
    return `${formatWeight(weights[0], exercise.perHand)} × ${exercise.reps.join(", ")}`;
  }
  const sets = exercise.reps.map((r, set) => `${displayWeight(weights[set], unit)}×${r}`).join(", ");
  return `${sets} ${unit}${exercise.perHand ? " each" : ""}`;
}

// Rest in minutes -> "90 sec" or "3 min"
function formatRest(minutes) {
  return minutes < 2 ? `${minutes * 60} sec` : `${minutes} min`;
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

// A grouped-list row: title and subtitle on the left, optional value on the right.
// Uses textContent so text can never be read as HTML.
function listItem(title, subtitle, value) {
  const item = document.createElement("li");
  item.innerHTML = `<div><div class="title"></div><div class="subtitle"></div></div><div class="value"></div>`;
  item.querySelector(".title").textContent = title;
  item.querySelector(".subtitle").textContent = subtitle || "";
  item.querySelector(".value").textContent = value || "";
  return item;
}

let toastTimer;
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 2500);
}

// ----- Tabs -----
const tabButtons = document.querySelectorAll(".tab-bar button");

tabButtons.forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});

function showTab(name) {
  tabButtons.forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.id === `tab-${name}`);
  });
  window.scrollTo(0, 0);
}

// ----- Segmented pickers -----
// Highlights the button matching `value` and calls onChange(newValue) on tap.
// Returns a function to change the highlight from code.
function setupSegmented(id, value, onChange) {
  const buttons = document.querySelectorAll(`#${id} button`);

  function highlight(current) {
    buttons.forEach((b) => b.classList.toggle("active", b.dataset.value === current));
  }

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      highlight(button.dataset.value);
      onChange(button.dataset.value);
    });
  });

  highlight(value);
  return highlight;
}

// ----- Units (picker on both Setup and Settings) -----
const highlightSetupUnit = setupSegmented("setup-unit", unit, setUnit);
const highlightSettingsUnit = setupSegmented("unit-picker", unit, setUnit);

function setUnit(value) {
  unit = value;
  store.save("unit", unit);
  highlightSetupUnit(unit);
  highlightSettingsUnit(unit);
  document.querySelectorAll(".unit-placeholder").forEach((input) => (input.placeholder = unit));
  if (program) renderAll();
}

// ----- Setup -----
const setupAnswers = { goal: "powerbuilding", experience: "beginner", equipment: "barbell", shoulders: "no" };

const GOAL_HINTS = {
  powerlifting: "Heavy, low-rep compounds (5×3) and a couple of accessories. Built to raise your squat, bench, and deadlift.",
  powerbuilding: "Strength-focused compounds (4×5) plus accessories for size. A mix of both.",
  bodybuilding: "Moderate-weight compounds (4×8) and more accessory work for muscle growth.",
};

const EXPERIENCE_HINTS = {
  beginner: "Less than about a year of consistent lifting. Lower-body lifts go up 10 lb (5 kg) per successful session, upper-body 5 lb (2.5 kg).",
  experienced: "A year or more. All lifts go up 5 lb (2.5 kg) per successful session.",
};

setupSegmented("setup-goal", setupAnswers.goal, (v) => { setupAnswers.goal = v; renderSetupHints(); });
setupSegmented("setup-experience", setupAnswers.experience, (v) => { setupAnswers.experience = v; renderSetupHints(); });
const EQUIPMENT_HINTS = {
  barbell: "Barbell squat, bench, deadlift, and press. You can swap any exercise to dumbbells during a workout.",
  mixed: "Barbell for the main lifts; dumbbells for the compound variations like incline press, rows, split squats, and RDLs.",
  dumbbells: "Uses dumbbell versions wherever there's a good one. Single-arm and single-leg work also evens out left/right differences.",
};

const SHOULDER_HINTS = {
  no: "Every program pairs pressing with more pulling and includes rear-delt and rotator-cuff work.",
  yes: "Pressing uses dumbbells and a neutral grip, which let your shoulder move naturally. Stop any exercise that hurts, and see a professional for ongoing pain.",
};

setupSegmented("setup-equipment", setupAnswers.equipment, (v) => { setupAnswers.equipment = v; renderSetupHints(); });
setupSegmented("setup-shoulders", setupAnswers.shoulders, (v) => { setupAnswers.shoulders = v; renderSetupHints(); });

function renderSetupHints() {
  document.getElementById("goal-hint").textContent = GOAL_HINTS[setupAnswers.goal];
  document.getElementById("experience-hint").textContent = EXPERIENCE_HINTS[setupAnswers.experience];
  document.getElementById("equipment-hint").textContent = EQUIPMENT_HINTS[setupAnswers.equipment];
  document.getElementById("shoulders-hint").textContent = SHOULDER_HINTS[setupAnswers.shoulders];
  document.querySelectorAll(".unit-placeholder").forEach((input) => (input.placeholder = unit));
}

const setupForm = document.getElementById("setup-form");

setupForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const maxes = {};
  for (const id of MAIN_LIFTS) {
    const weight = Number(setupForm[`${id}-weight`].value);
    const reps = Number(setupForm[`${id}-reps`].value);
    maxes[id] = weight > 0 && reps >= 1
      ? { weightKg: toKg(weight, unit), reps: Math.min(reps, 10) }
      : null;
  }

  program = createProgram({ ...setupAnswers, maxes }, unit);
  session = null;
  store.save("program", program);
  store.save("session", session);
  start();
  showToast("Program created 💪");
});

// ----- Workout -----
const sessionEl = document.getElementById("session");

function renderWorkout() {
  if (!session) {
    session = buildSession(program, unit);
    store.save("session", session);
    store.save("program", program); // building can set starting weights
  }

  document.getElementById("day-label").textContent =
    `Workout ${session.dayIndex + 1} of ${getSplit().length} · ${session.dayName} · ≈ ${session.minutes} min`;

  const block = BLOCK_WEEKS[session.week - 1];
  const blockLabel = document.getElementById("block-label");
  blockLabel.textContent = `Cycle ${session.week} of ${blockLength(program)} · ${block.name}: ${block.note}`;
  blockLabel.classList.toggle("deload", session.week === 4);

  // Names and numbers here come from the app itself, so innerHTML is safe
  const warmUp = `
    <div class="card exercise">
      <span class="exercise-name">Warm-up</span>
      <div class="exercise-target">${session.warmUp}</div>
    </div>`;
  sessionEl.innerHTML = warmUp + session.exercises.map(exerciseCard).join("");
}

const EQUIPMENT_NAMES = { barbell: "barbell", dumbbell: "dumbbells", cable: "cable", machine: "machine", bodyweight: "bodyweight" };

function exerciseCard(exercise, index) {
  const sets = exercise.reps.length;
  const target = exercise.repRange
    ? `${sets} × ${exercise.targetReps} (range ${exercise.repRange[0]}–${exercise.repRange[1]})`
    : `${sets} × ${exercise.targetReps}`;
  const planned = exercise.plannedKg ? ` @ ${formatWeight(exercise.plannedKg, exercise.perHand)}` : "";
  const tag = { main: "Main", secondary: "Compound", accessory: "Accessory" }[exercise.role];
  const weightValue = exercise.weightKg ? displayWeight(exercise.weightKg, unit) : "";

  // Swap button: to this block's variation's alternative, or back
  const variant = EXERCISES[slotVariant(program, exercise.slotId)];
  const swapTo = (program.swaps || {})[exercise.slotId] ? variant : EXERCISES[variant.alt];
  const swapButton = variant.alt
    ? `<button class="swap" data-swap="${index}">⇄ Use ${EQUIPMENT_NAMES[swapTo.equipment]}</button>`
    : "";

  // "All sets" weight; each set also has its own weight box under it
  const weightRow = exercise.bodyweight ? "" : `
    <div class="input-row">
      <span class="label">All sets</span>
      <input class="weight-input" type="number" inputmode="decimal" min="0" step="any"
             data-exercise="${index}" data-field="weight" value="${weightValue}" placeholder="Pick">
      <span>${unit}${exercise.perHand ? " each" : ""}</span>
    </div>`;

  // Each set: weight and reps inputs with a ✓ button under them; checked sets turn green
  const done = exercise.done || [];
  const weights = setWeights(exercise);
  const setInputs = exercise.reps.map((reps, set) => `
    <div class="set${done[set] ? " done" : ""}">
      ${exercise.bodyweight ? "" : `<input class="set-input set-weight" type="number" inputmode="decimal" min="0" step="any"
             data-exercise="${index}" data-field="set-weight" data-set="${set}"
             value="${weights[set] ? displayWeight(weights[set], unit) : ""}" aria-label="Set ${set + 1} weight">`}
      <input class="set-input" type="number" inputmode="numeric" min="0"
             data-exercise="${index}" data-set="${set}" value="${reps}" aria-label="Set ${set + 1} reps">
      <button class="set-check" data-exercise="${index}" data-check="${set}" aria-label="Set ${set + 1} done">✓</button>
    </div>`).join("");
  const allDone = exercise.reps.every((r, set) => done[set]);

  return `
    <div class="card exercise${allDone ? " complete" : ""}">
      <div class="exercise-header">
        <span class="exercise-name">${exercise.name}</span>
        <span class="tag ${exercise.role}">${tag}</span>
      </div>
      <div class="exercise-target">Target: ${target}${exercise.bodyweight ? "" : planned} · rest ${formatRest(exercise.rest)}</div>
      ${exercise.effort ? `<div class="exercise-effort">${exercise.effort}${exercise.tip ? `. ${exercise.tip}` : ""}</div>` : ""}
      ${swapButton}
      ${weightRow}
      <div class="input-row sets-row">
        <span class="label set-labels">${exercise.bodyweight ? "" : `<span>${unit}</span>`}<span>Reps</span></span>${setInputs}
      </div>
    </div>`;
}

// Save every change right away, so nothing is lost if the app is closed mid-workout
sessionEl.addEventListener("input", (event) => {
  const input = event.target;
  const exercise = session.exercises[input.dataset.exercise];
  if (!exercise) return;

  const value = Number(input.value) || 0;
  if (input.dataset.field === "weight") {
    // The "all sets" box fills every set's weight box
    exercise.weightKg = toKg(value, unit);
    exercise.weights = exercise.reps.map(() => exercise.weightKg);
    input.closest(".exercise").querySelectorAll(".set-weight").forEach((box) => { box.value = input.value; });
  } else if (input.dataset.field === "set-weight") {
    exercise.weights = setWeights(exercise);
    exercise.weights[input.dataset.set] = toKg(value, unit);
  } else {
    exercise.reps[input.dataset.set] = value;
  }
  store.save("session", session);
});

// Swap an exercise to its dumbbell (or other) alternative; remembered from now on
sessionEl.addEventListener("click", (event) => {
  // ✓ button: toggle the set done/not done (no re-render, so typing isn't interrupted)
  const check = event.target.closest("[data-check]");
  if (check) {
    const exercise = session.exercises[check.dataset.exercise];
    exercise.done = exercise.done || exercise.reps.map(() => false);
    exercise.done[check.dataset.check] = !exercise.done[check.dataset.check];
    store.save("session", session);

    check.closest(".set").classList.toggle("done", exercise.done[check.dataset.check]);
    check.closest(".exercise").classList.toggle("complete", exercise.done.every(Boolean));
    return;
  }

  const button = event.target.closest("[data-swap]");
  if (!button) return;

  swapExercise(program, session, Number(button.dataset.swap), unit);
  store.save("program", program);
  store.save("session", session);
  renderWorkout();
  renderProgress();
  renderWeek();
});

document.getElementById("finish-button").addEventListener("click", () => {
  const unchecked = session.exercises.reduce(
    (count, e) => count + e.reps.filter((r, set) => !(e.done || [])[set]).length, 0);
  if (unchecked > 0 &&
      !confirm(`${unchecked} set${unchecked === 1 ? " isn't" : "s aren't"} checked off. Finish anyway? The reps you entered are saved.`)) {
    return;
  }

  const entry = finishSession(program, session, unit);
  history.unshift(entry);
  session = null;

  store.save("program", program);
  store.save("history", history);
  store.save("session", session);

  renderAll();
  window.scrollTo(0, 0);
  showToast(`Saved! Next up: ${getSplit(program)[program.nextDay].name}`);
});

// ----- Cycle (the "week" tab) -----
// The current cycle (one pass through the rotation; called "week" in the code):
// workouts done, workouts to go, and a collapsed preview of the next cycle.
function renderWeek() {
  const container = document.getElementById("week");
  container.innerHTML = "";

  const week = currentWeek(program);
  const nextWeek = weekAfter(program, week);
  const split = getSplit(program);
  const block = BLOCK_WEEKS[week - 1];

  const upcoming = [];
  for (let i = program.nextDay; i < split.length; i++) upcoming.push(buildDay(program, i, unit, week));
  const minutesLeft = upcoming.reduce((total, day) => total + day.minutes, 0);

  document.getElementById("week-summary").textContent =
    `Cycle ${week} of ${blockLength(program)} · ${block.name}: ${block.note}\n` +
    `${program.nextDay} of ${split.length} workouts done · ≈ ${minutesLeft} min to go`;

  // Days already done this week, with the date from history when available
  if (program.nextDay > 0) {
    container.appendChild(sectionHeader("Done"));
    const list = document.createElement("ul");
    list.className = "list";
    for (let i = 0; i < program.nextDay; i++) {
      const entry = history.find((e) => e.dayName === split[i].name);
      const item = listItem(split[i].name, entry ? formatDate(entry.date) : "", "✓");
      item.querySelector(".value").classList.add("done");
      list.appendChild(item);
    }
    container.appendChild(list);
  }

  container.appendChild(sectionHeader("Up next"));
  upcoming.forEach((day, k) => container.appendChild(weekDayCard(day, k === 0)));

  const nextHeader = nextWeek === 1 ? "Next block · new exercise variations" : "Next cycle";
  container.appendChild(sectionHeader(`${nextHeader} · ${BLOCK_WEEKS[nextWeek - 1].name}`));
  const nextProgram = nextWeek === 1 ? { ...program, block: (program.block || 1) + 1, lifts: { ...program.lifts } } : program;
  for (let i = 0; i < split.length; i++) {
    container.appendChild(weekDayCard(buildDay(nextProgram, i, unit, nextWeek), false));
  }
}

function sectionHeader(text) {
  const header = document.createElement("h2");
  header.className = "section-header";
  header.textContent = text;
  return header;
}

// A collapsible card: day name and time; tap to see the exercises
function weekDayCard(day, isNext) {
  const card = document.createElement("details");
  card.className = "card week-day";
  card.open = isNext;
  card.innerHTML = `
    <summary>
      <span><span class="exercise-name"></span>${isNext ? ' <span class="tag main">Next</span>' : ""}</span>
      <span class="week-minutes"></span>
    </summary>`;
  card.querySelector(".exercise-name").textContent = day.dayName;
  card.querySelector(".week-minutes").textContent = `≈ ${day.minutes} min`;

  for (const exercise of day.exercises) {
    let weight = "";
    if (!exercise.bodyweight) {
      weight = exercise.plannedKg ? ` @ ${formatWeight(exercise.plannedKg, exercise.perHand)}` : " · pick weight";
    }
    const row = document.createElement("div");
    row.className = "week-row";
    row.innerHTML = `<span></span><span class="week-detail"></span>`;
    row.children[0].textContent = exercise.name;
    row.children[1].textContent = `${exercise.reps.length} × ${exercise.targetReps}${weight}`;
    card.appendChild(row);
  }
  return card;
}

// ----- History -----
function renderHistory() {
  const container = document.getElementById("history");
  container.innerHTML = "";
  document.getElementById("history-empty").hidden = history.length > 0;

  for (const entry of history) {
    const list = document.createElement("ul");
    list.className = "list";

    const blockWeek = entry.week ? ` · ${BLOCK_WEEKS[entry.week - 1].name} cycle` : "";
    const header = listItem(entry.dayName, formatDate(entry.date) + blockWeek);
    header.classList.add("header");
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => deleteSession(entry.id));
    header.querySelector(".value").replaceWith(deleteButton);
    list.appendChild(header);

    for (const exercise of entry.exercises) {
      list.appendChild(listItem(exercise.name, formatSets(exercise), judgeSets(exercise).hitAll ? "✓" : ""));
    }

    container.appendChild(list);
  }
}

function deleteSession(id) {
  if (!confirm("Delete this workout from history? Weight changes it caused are kept.")) return;
  history = history.filter((entry) => entry.id !== id);
  store.save("history", history);
  renderHistory();
  renderProgress();
  renderWeek();
}

// ----- Progress -----
// For each main lift: next target, best estimated 1RM vs. at setup, and recent sessions.
function renderProgress() {
  const container = document.getElementById("progress");
  container.innerHTML = "";

  // The main lift of each training day (after swaps, e.g. DB Bench Press)
  const mainSlots = getSplit(program).filter((day) => day.main).map((day) => ({ slotId: day.main, role: "main" }));

  for (const slot of mainSlots) {
    const next = buildExercise(program, slot, unit);
    const id = next.id;

    // Best estimated 1RM from each session that included this lift (newest first)
    // Deload weeks are left out: their light weights aren't a strength measure
    const sessions = history
      .filter((entry) => entry.week !== 4)
      .map((entry) => ({ date: entry.date, lift: entry.exercises.find((e) => e.id === id) }))
      .filter((s) => s.lift && Math.max(...s.lift.reps) > 0)
      .map((s) => ({ ...s, oneRepMax: bestSet1RM(s.lift) })); // best set

    // Training sets aren't max efforts, so compare your *best* estimate to setup
    const startMax = program.startMaxes[id]; // only barbell main lifts have one
    const bestMax = Math.max(startMax || 0, ...sessions.map((s) => s.oneRepMax));
    const roundedMax = (kg) => (kg ? `${Math.round(fromKg(kg, unit))} ${unit}` : "–");

    const header = document.createElement("h2");
    header.className = "section-header";
    header.textContent = EXERCISES[id].name;
    container.appendChild(header);

    // Chart: setup estimate plus each session, oldest first
    const chartPoints = sessions.map((s) => ({
      date: s.date,
      kg: s.oneRepMax,
      label: `${formatDate(s.date)} · ${formatSets(s.lift)}`,
    })).reverse();
    if (startMax) {
      chartPoints.unshift({ date: program.createdAt, kg: startMax, label: "At setup (from your heavy set)", isSetup: true });
    }
    if (chartPoints.length > 0) {
      container.appendChild(progressChart(chartPoints, unit));
    }

    const list = document.createElement("ul");
    list.className = "list";
    const nextWeight = next.plannedKg ? `${formatWeight(next.plannedKg, next.perHand)} × ` : "";
    list.appendChild(listItem("Next workout", "", `${nextWeight}${next.targetReps}`));
    list.appendChild(listItem("Best estimated 1RM", "", roundedMax(bestMax)));
    list.appendChild(listItem("At setup", "", roundedMax(startMax)));

    for (const s of sessions.slice(0, 5)) {
      list.appendChild(listItem(
        formatDate(s.date),
        formatSets(s.lift),
        `e1RM ${roundedMax(s.oneRepMax)}`
      ));
    }

    container.appendChild(list);
  }
}

// ----- Settings -----
function renderSettings() {
  const goal = { powerlifting: "Powerlifting", powerbuilding: "Powerlifting + Bodybuilding", bodybuilding: "Bodybuilding" }[program.goal];
  const level = program.experience === "beginner" ? "Beginner" : "Experienced";
  document.getElementById("program-summary").textContent =
    `${goal} · ${level} · block ${program.block || 1}, cycle ${currentWeek(program)} of ${blockLength(program)}`;
  highlightDeload(deloadMode(program));
  document.getElementById("deload-hint").textContent = DELOAD_HINTS[deloadMode(program)];
}

const DELOAD_HINTS = {
  always: "Cycle 4 of every block is a lighter one: half the sets at 80%.",
  auto: "No planned deload weeks. If you miss a lift twice in a row, its weight drops 10% automatically. Research hasn't shown planned deloads improve results.",
};

const highlightDeload = setupSegmented("deload-picker", "always", (value) => {
  program.deloads = value;
  if (value === "auto" && currentWeek(program) === 4) { // skip a pending deload: start the next block
    program.week = 1;
    program.block = (program.block || 1) + 1;
  }
  if (session && session.week !== currentWeek(program)) session = null; // rebuild today's workout
  store.save("program", program);
  store.save("session", session);
  renderAll();
});

document.getElementById("redo-setup-button").addEventListener("click", () => {
  if (!confirm("Start a new setup? Your history is kept, but current weights are recalculated.")) return;
  program = null;
  session = null;
  store.save("program", program);
  store.save("session", session);
  start();
});

document.getElementById("erase-button").addEventListener("click", () => {
  if (!confirm("Erase your program and all history? This can't be undone.")) return;
  localStorage.clear();
  location.reload();
});

// ----- Offline support -----
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}

// ----- Start -----
function renderAll() {
  renderWorkout();
  renderWeek();
  renderHistory();
  renderProgress();
  renderSettings();
}

function start() {
  // Upgrade programs saved by an older app version; if that's not possible,
  // set up again (history is kept)
  if (program && program.version !== PROGRAM_VERSION) {
    program = migrateProgram(program);
    session = null; // today's workout may come from the old plan; rebuild it
    store.save("session", session);
    if (!program) {
      setTimeout(() => showToast("The app was updated. Please set up your program again."), 300);
    }
    store.save("program", program);
  }
  // A workout saved by an older version lacks time estimates or a block week; rebuild it
  if (!program || (session && (session.minutes === undefined || session.week === undefined))) {
    session = null;
    store.save("session", session);
  }

  const needsSetup = !program;
  document.body.classList.toggle("setup-mode", needsSetup);

  if (needsSetup) {
    renderSetupHints();
    showTab("setup");
  } else {
    renderAll();
    showTab("workout");
  }
}

start();
