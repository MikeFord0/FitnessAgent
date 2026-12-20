// ----- App state -----
let unit = store.load("unit", "lb");   // display unit: "lb" or "kg"
let log = store.load("log", []);       // [{ id, date, exercise, sets, reps, weightKg }]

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

// ----- Log -----
const logForm = document.getElementById("log-form");
const logList = document.getElementById("log-list");

logForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(logForm);

  log.unshift({
    id: Date.now(),
    date: new Date().toISOString(),
    exercise: form.get("exercise").trim(),
    sets: Number(form.get("sets")),
    reps: Number(form.get("reps")),
    weightKg: toKg(Number(form.get("weight")) || 0, unit),
  });

  store.save("log", log);
  logForm.reset();
  renderLog();
});

function renderLog() {
  logList.innerHTML = "";

  for (const entry of log) {
    const weight = entry.weightKg
      ? ` @ ${Math.round(fromKg(entry.weightKg, unit) * 10) / 10} ${unit}`
      : "";
    const date = new Date(entry.date).toLocaleDateString();

    const item = document.createElement("li");
    item.innerHTML = `
      <div>
        <div class="title"></div>
        <div class="subtitle"></div>
      </div>
      <button class="delete">Delete</button>`;
    // textContent (not innerHTML) so typed text can't inject HTML
    item.querySelector(".title").textContent = entry.exercise;
    item.querySelector(".subtitle").textContent =
      `${entry.sets} × ${entry.reps}${weight} · ${date}`;
    item.querySelector(".delete").addEventListener("click", () => deleteEntry(entry.id));

    logList.appendChild(item);
  }
}

function deleteEntry(id) {
  log = log.filter((entry) => entry.id !== id);
  store.save("log", log);
  renderLog();
}

// ----- Settings: units -----
const unitButtons = document.querySelectorAll("#unit-picker button");

unitButtons.forEach((button) => {
  button.addEventListener("click", () => {
    unit = button.dataset.unit;
    store.save("unit", unit);
    renderUnits();
    renderLog();
  });
});

function renderUnits() {
  unitButtons.forEach((b) => b.classList.toggle("active", b.dataset.unit === unit));
  logForm.weight.placeholder = `Weight (${unit})`;
}

// ----- Offline support -----
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}

// ----- Start -----
renderUnits();
renderLog();
