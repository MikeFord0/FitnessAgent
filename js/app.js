// ----- App state -----
let unit = store.load("unit", "lb");        // display unit: "lb" or "kg"
let program = store.load("program", null);  // see createProgram() in program.js
let history = store.load("history", []);    // finished sessions, newest first
let session = store.load("session", null);  // today's workout, saved as you type

// ----- Helpers -----
function formatWeight(kg, perHand) {
  return `${displayWeight(kg, unit)} ${unit}${perHand ? " each" : ""}`;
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
const setupAnswers = { goal: "powerbuilding", experience: "beginner", days: "4", equipment: "barbell", shoulders: "no" };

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

setupSegmented("setup-days", setupAnswers.days, (v) => { setupAnswers.days = v; });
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
      ? { weightKg: toKg(weight, unit), reps: Math.min(reps, 12) }
      : null;
  }

  program = createProgram({ ...setupAnswers, days: Number(setupAnswers.days), maxes }, unit);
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
    `Day ${session.dayIndex + 1} of ${program.days} · ${session.dayName} · ≈ ${session.minutes} min`;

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

  // Swap button: to the alternative, or back to the original
  const slot = EXERCISES[exercise.slotId];
  const swapTo = exercise.id === exercise.slotId ? EXERCISES[slot.alt] : slot;
  const swapButton = slot.alt
    ? `<button class="swap" data-swap="${index}">⇄ Use ${EQUIPMENT_NAMES[swapTo.equipment]}</button>`
    : "";

  const weightRow = exercise.bodyweight ? "" : `
    <div class="input-row">
      <span class="label">Weight</span>
      <input class="weight-input" type="number" inputmode="decimal" min="0" step="any"
             data-exercise="${index}" data-field="weight" value="${weightValue}" placeholder="Pick">
      <span>${unit}${exercise.perHand ? " each" : ""}</span>
    </div>`;

  const setInputs = exercise.reps.map((reps, set) => `
    <input class="set-input" type="number" inputmode="numeric" min="0"
           data-exercise="${index}" data-set="${set}" value="${reps}" aria-label="Set ${set + 1} reps">`).join("");

  return `
    <div class="card exercise">
      <div class="exercise-header">
        <span class="exercise-name">${exercise.name}</span>
        <span class="tag ${exercise.role}">${tag}</span>
      </div>
      <div class="exercise-target">Target: ${target}${exercise.bodyweight ? "" : planned} · rest ${formatRest(exercise.rest)}</div>
      ${swapButton}
      ${weightRow}
      <div class="input-row"><span class="label">Reps</span>${setInputs}</div>
    </div>`;
}

// Save every change right away, so nothing is lost if the app is closed mid-workout
sessionEl.addEventListener("input", (event) => {
  const input = event.target;
  const exercise = session.exercises[input.dataset.exercise];
  if (!exercise) return;

  const value = Number(input.value) || 0;
  if (input.dataset.field === "weight") {
    exercise.weightKg = toKg(value, unit);
  } else {
    exercise.reps[input.dataset.set] = value;
  }
  store.save("session", session);
});

// Swap an exercise to its dumbbell (or other) alternative; remembered from now on
sessionEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-swap]");
  if (!button) return;

  swapExercise(program, session, Number(button.dataset.swap), unit);
  store.save("program", program);
  store.save("session", session);
  renderWorkout();
  renderProgress();
});

document.getElementById("finish-button").addEventListener("click", () => {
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

// ----- History -----
function renderHistory() {
  const container = document.getElementById("history");
  container.innerHTML = "";
  document.getElementById("history-empty").hidden = history.length > 0;

  for (const entry of history) {
    const list = document.createElement("ul");
    list.className = "list";

    const header = listItem(entry.dayName, formatDate(entry.date));
    header.classList.add("header");
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => deleteSession(entry.id));
    header.querySelector(".value").replaceWith(deleteButton);
    list.appendChild(header);

    for (const exercise of entry.exercises) {
      const weight = exercise.weightKg ? `${formatWeight(exercise.weightKg, exercise.perHand)} × ` : "";
      const hitAll = exercise.reps.every((r) => r >= exercise.targetReps);
      list.appendChild(listItem(exercise.name, `${weight}${exercise.reps.join(", ")}`, hitAll ? "✓" : ""));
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
    const sessions = history
      .map((entry) => ({ date: entry.date, lift: entry.exercises.find((e) => e.id === id) }))
      .filter((s) => s.lift && Math.max(...s.lift.reps) > 0)
      .map((s) => ({ ...s, oneRepMax: estimate1RM(s.lift.weightKg, Math.max(...s.lift.reps)) }));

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
      label: `${formatDate(s.date)} · ${formatWeight(s.lift.weightKg, next.perHand)} × ${s.lift.reps.join(", ")}`,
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
        `${formatWeight(s.lift.weightKg, next.perHand)} × ${s.lift.reps.join(", ")}`,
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
    `${goal} · ${level} · ${program.days} days/week`;
}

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
  renderHistory();
  renderProgress();
  renderSettings();
}

function start() {
  // Upgrade programs saved by an older app version; if that's not possible,
  // set up again (history is kept)
  if (program && program.version !== PROGRAM_VERSION) {
    program = migrateProgram(program);
    if (!program) {
      setTimeout(() => showToast("The app was updated. Please set up your program again."), 300);
    }
    store.save("program", program);
  }
  // A workout saved by an older version lacks time estimates; rebuild it
  if (!program || (session && session.minutes === undefined)) {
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
