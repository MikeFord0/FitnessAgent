// Saves and loads app data in the phone's local storage, plus weight math.
// Weights are always stored in kg; convert only for display.

const KG_PER_LB = 0.45359237;

const store = {
  load(key, fallback) {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  },

  save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },
};

function toKg(weight, unit) {
  return unit === "lb" ? weight * KG_PER_LB : weight;
}

function fromKg(kg, unit) {
  return unit === "lb" ? kg / KG_PER_LB : kg;
}

// Round to a weight you can load on a bar: 5 lb or 2.5 kg steps
function roundToPlate(kg, unit) {
  return unit === "lb"
    ? Math.round(kg / KG_PER_LB / 5) * 5 * KG_PER_LB
    : Math.round(kg / 2.5) * 2.5;
}

// The number to show the user, e.g. 102.06 kg -> 225 (lb)
function displayWeight(kg, unit) {
  return Math.round(fromKg(roundToPlate(kg, unit), unit) * 10) / 10;
}

// Estimated one-rep max (Epley formula). Example: 200 × 5 -> 233
function estimate1RM(weight, reps) {
  return reps <= 1 ? weight : weight * (1 + reps / 30);
}

// The reverse: how much you can lift for `reps` given a 1RM
function weightForReps(oneRepMax, reps) {
  return reps <= 1 ? oneRepMax : oneRepMax / (1 + reps / 30);
}
