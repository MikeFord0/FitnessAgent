// Builds a program from the setup answers and applies progressive overload.
// Uses EXERCISES from exercises.js and the weight math in store.js.

// Sets and reps for each exercise type, per goal
const GOAL_SCHEMES = {
  powerlifting: {
    main:      { sets: 5, reps: 3 },
    secondary: { sets: 3, reps: 6 },
    accessory: { sets: 3, min: 8, max: 12 },
    accessoryCount: 2,
  },
  powerbuilding: {
    main:      { sets: 4, reps: 5 },
    secondary: { sets: 3, reps: 8 },
    accessory: { sets: 3, min: 8, max: 12 },
    accessoryCount: 3,
  },
  bodybuilding: {
    main:      { sets: 4, reps: 8 },
    secondary: { sets: 3, reps: 10 },
    accessory: { sets: 3, min: 10, max: 15 },
    accessoryCount: 4,
  },
};

// The rotation of training days. Accessories are listed in priority order;
// the goal decides how many are used (accessoryCount).
const FOUR_DAY_SPLIT = [
  { name: "Squat Day",    main: "squat",    secondary: ["romanian_deadlift"], accessories: ["leg_press", "leg_curl", "calf_raise", "hanging_leg_raise"] },
  { name: "Bench Day",    main: "bench",    secondary: ["close_grip_bench"],  accessories: ["db_row", "lateral_raise", "triceps_pushdown", "chest_fly"] },
  { name: "Deadlift Day", main: "deadlift", secondary: ["front_squat"],       accessories: ["lat_pulldown", "back_extension", "db_curl", "face_pull"] },
  { name: "Press Day",    main: "ohp",      secondary: ["incline_bench"],     accessories: ["cable_row", "lateral_raise", "triceps_pushdown", "db_curl"] },
];

const SPLITS = {
  3: [
    { name: "Squat Day",    main: "squat",    secondary: ["close_grip_bench"],  accessories: ["leg_curl", "db_row", "calf_raise", "hanging_leg_raise"] },
    { name: "Bench Day",    main: "bench",    secondary: ["romanian_deadlift"], accessories: ["lat_pulldown", "lateral_raise", "triceps_pushdown", "db_curl"] },
    { name: "Deadlift Day", main: "deadlift", secondary: ["incline_bench"],     accessories: ["leg_press", "cable_row", "face_pull", "chest_fly"] },
  ],
  4: FOUR_DAY_SPLIT,
  5: [
    ...FOUR_DAY_SPLIT,
    { name: "Volume Day", main: null, secondary: ["pause_squat", "barbell_row"], accessories: ["leg_extension", "chest_fly", "db_curl", "face_pull"] },
  ],
};

// answers: { goal, experience, days, maxes: { squat: { weightKg, reps } | null, ... } }
function createProgram(answers, unit) {
  const scheme = GOAL_SCHEMES[answers.goal];
  const split = SPLITS[answers.days];

  // Estimated 1RM for each main lift, from the heavy set entered in setup
  const startMaxes = {};
  for (const id of MAIN_LIFTS) {
    const set = answers.maxes[id];
    startMaxes[id] = set ? estimate1RM(set.weightKg, set.reps) : null;
  }

  // Starting weight (and rep target) for every exercise in the program
  const lifts = {};
  for (const day of split) {
    for (const id of exercisesForDay(day, scheme)) {
      lifts[id] = lifts[id] || startingState(id, scheme, startMaxes, unit);
    }
  }

  return {
    goal: answers.goal,
    experience: answers.experience,
    split,
    startMaxes,
    lifts,
    nextDay: 0,
    createdAt: new Date().toISOString(),
  };
}

function exercisesForDay(day, scheme) {
  return [
    ...(day.main ? [day.main] : []),
    ...day.secondary,
    ...day.accessories.slice(0, scheme.accessoryCount),
  ];
}

function startingState(id, scheme, startMaxes, unit) {
  const exercise = EXERCISES[id];

  if (exercise.type === "accessory") {
    return { weightKg: 0, reps: scheme.accessory.min, fails: 0 };
  }

  const oneRepMax = exercise.type === "main"
    ? startMaxes[id]
    : startMaxes[exercise.parent] && startMaxes[exercise.parent] * exercise.ratio;

  // Start at 90% of what you could do for these reps, to leave room to progress
  const reps = scheme[exercise.type].reps;
  const weightKg = oneRepMax
    ? roundToPlate(weightForReps(oneRepMax, reps) * 0.9, unit)
    : barWeight(unit);

  return { weightKg: Math.max(weightKg, barWeight(unit)), fails: 0 };
}

function barWeight(unit) {
  return unit === "lb" ? 45 * KG_PER_LB : 20;
}

// Today's workout: the next day in the rotation, with target weights and reps
function buildSession(program) {
  const scheme = GOAL_SCHEMES[program.goal];
  const day = program.split[program.nextDay];

  const exercises = exercisesForDay(day, scheme).map((id) => {
    const exercise = EXERCISES[id];
    const state = program.lifts[id];
    const plan = scheme[exercise.type];
    const targetReps = exercise.type === "accessory" ? state.reps : plan.reps;

    return {
      id,
      name: exercise.name,
      type: exercise.type,
      bodyweight: Boolean(exercise.bodyweight),
      plannedKg: state.weightKg,
      weightKg: state.weightKg,             // what the user actually lifts
      targetReps,
      repRange: exercise.type === "accessory" ? [plan.min, plan.max] : null,
      reps: Array(plan.sets).fill(targetReps), // reps done per set (editable)
    };
  });

  return { dayIndex: program.nextDay, dayName: day.name, exercises };
}

// Applies progressive overload, moves to the next day, and returns a history entry
function finishSession(program, session, unit) {
  const scheme = GOAL_SCHEMES[program.goal];

  for (const exercise of session.exercises) {
    const state = program.lifts[exercise.id];
    if (exercise.type === "accessory") {
      progressAccessory(state, exercise, scheme.accessory, unit);
    } else {
      progressCompound(state, exercise, program.experience, unit);
    }
  }

  program.nextDay = (program.nextDay + 1) % program.split.length;

  return {
    id: Date.now(),
    date: new Date().toISOString(),
    dayName: session.dayName,
    exercises: session.exercises.map((e) => ({
      id: e.id,
      name: e.name,
      weightKg: e.weightKg,
      reps: e.reps,
      targetReps: e.targetReps,
    })),
  };
}

// Compound lifts: hit every set -> add weight. Miss twice in a row -> drop 10%.
// Example (beginner, lb): squat 225 × 5,5,5,5 -> next time 235.
function progressCompound(state, exercise, experience, unit) {
  const hitAll = exercise.reps.every((r) => r >= exercise.targetReps);

  if (hitAll) {
    state.weightKg = exercise.weightKg + compoundIncrement(exercise.id, experience, unit);
    state.fails = 0;
  } else {
    state.fails += 1;
    state.weightKg = exercise.weightKg;
    if (state.fails >= 2) {
      state.weightKg = exercise.weightKg * 0.9;
      state.fails = 0;
    }
  }

  state.weightKg = Math.max(roundToPlate(state.weightKg, unit), barWeight(unit));
}

// Beginners add 10 lb / 5 kg to lower-body lifts; everything else 5 lb / 2.5 kg
function compoundIncrement(id, experience, unit) {
  const bigJump = EXERCISES[id].lower && experience === "beginner";
  if (unit === "lb") return (bigJump ? 10 : 5) * KG_PER_LB;
  return bigJump ? 5 : 2.5;
}

// Accessories, double progression: hit the rep target on every set -> +1 rep next time.
// At the top of the range -> add weight and go back to the bottom of the range.
// Example (8–12): 50 lb × 12,12,12 -> next time 55 lb × 8.
function progressAccessory(state, exercise, plan, unit) {
  state.weightKg = exercise.weightKg;

  const hitAll = exercise.reps.every((r) => r >= exercise.targetReps);
  if (!hitAll) return;

  if (exercise.targetReps < plan.max) {
    state.reps = exercise.targetReps + 1;
  } else if (!exercise.bodyweight && exercise.weightKg > 0) {
    state.weightKg = roundToPlate(exercise.weightKg + toKg(unit === "lb" ? 5 : 2.5, unit), unit);
    state.reps = plan.min;
  }
}
