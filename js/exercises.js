// Exercise library.
// type "main":      the four main lifts, started from your setup numbers
// type "secondary": compound variations, started at `ratio` × the parent lift's 1RM
// type "accessory": you pick the starting weight; double progression after that
// lower: true for lower-body lifts (bigger weight jumps for beginners)
// bodyweight: true when there's no weight to enter

const EXERCISES = {
  // Main lifts
  squat:    { name: "Back Squat",     type: "main", lower: true },
  bench:    { name: "Bench Press",    type: "main", lower: false },
  deadlift: { name: "Deadlift",       type: "main", lower: true },
  ohp:      { name: "Overhead Press", type: "main", lower: false },

  // Secondary compounds
  pause_squat:       { name: "Pause Squat",       type: "secondary", parent: "squat",    ratio: 0.8,  lower: true },
  front_squat:       { name: "Front Squat",       type: "secondary", parent: "squat",    ratio: 0.75, lower: true },
  romanian_deadlift: { name: "Romanian Deadlift", type: "secondary", parent: "deadlift", ratio: 0.6,  lower: true },
  close_grip_bench:  { name: "Close-Grip Bench",  type: "secondary", parent: "bench",    ratio: 0.85, lower: false },
  incline_bench:     { name: "Incline Bench",     type: "secondary", parent: "bench",    ratio: 0.75, lower: false },
  barbell_row:       { name: "Barbell Row",       type: "secondary", parent: "bench",    ratio: 0.7,  lower: false },

  // Accessories
  leg_press:         { name: "Leg Press",              type: "accessory" },
  leg_curl:          { name: "Leg Curl",               type: "accessory" },
  leg_extension:     { name: "Leg Extension",          type: "accessory" },
  calf_raise:        { name: "Standing Calf Raise",    type: "accessory" },
  back_extension:    { name: "Back Extension",         type: "accessory", bodyweight: true },
  hanging_leg_raise: { name: "Hanging Leg Raise",      type: "accessory", bodyweight: true },
  lat_pulldown:      { name: "Lat Pulldown",           type: "accessory" },
  cable_row:         { name: "Seated Cable Row",       type: "accessory" },
  db_row:            { name: "Dumbbell Row",           type: "accessory" },
  face_pull:         { name: "Face Pull",              type: "accessory" },
  lateral_raise:     { name: "Dumbbell Lateral Raise", type: "accessory" },
  triceps_pushdown:  { name: "Triceps Pushdown",       type: "accessory" },
  db_curl:           { name: "Dumbbell Curl",          type: "accessory" },
  chest_fly:         { name: "Cable Chest Fly",        type: "accessory" },
};

const MAIN_LIFTS = ["squat", "bench", "deadlift", "ohp"];
