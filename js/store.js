// Saves and loads app data in the phone's local storage.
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
