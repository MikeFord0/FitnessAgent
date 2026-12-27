// Exercise library.
// pattern:   movement pattern, used to keep programs balanced (tests/check-balance.js)
//            "quad" | "ham" | "push-h" | "push-v" | "pull-h" | "pull-v" |
//            "rear-delt" (rear delts + rotator cuff) | "side-delt" |
//            "biceps" | "triceps" | "calf" | "core" | "traps"
// equipment: "barbell" | "dumbbell" | "cable" | "machine" | "bodyweight"
//            Barbell lifts add weight every successful session (linear progression);
//            everything else works up a rep range first (double progression).
// alt:       the swap offered on the Workout screen. Must have the same pattern.
// parent, ratio: starting weight = ratio × the parent lift's estimated 1RM
// perHand:   the weight is per dumbbell (shown as "each")
// lower:     lower-body lift (bigger weight jumps for beginners)

const EXERCISES = {
  // Main barbell lifts
  squat:    { name: "Back Squat",     pattern: "quad",   equipment: "barbell", lower: true, alt: "goblet_squat" },
  bench:    { name: "Bench Press",    pattern: "push-h", equipment: "barbell", alt: "db_bench" },
  deadlift: { name: "Deadlift",       pattern: "ham",    equipment: "barbell", lower: true, alt: "db_rdl" },
  ohp:      { name: "Overhead Press", pattern: "push-v", equipment: "barbell", alt: "db_shoulder_press" },

  // Barbell variations
  front_squat:       { name: "Front Squat",         pattern: "quad",   equipment: "barbell", lower: true, parent: "squat",    ratio: 0.75, alt: "db_split_squat" },
  romanian_deadlift: { name: "Romanian Deadlift",   pattern: "ham",    equipment: "barbell", lower: true, parent: "deadlift", ratio: 0.6,  alt: "db_rdl" },
  incline_bench:     { name: "Incline Bench Press", pattern: "push-h", equipment: "barbell", parent: "bench", ratio: 0.75, alt: "db_incline_press" },
  paused_bench:      { name: "Paused Bench (1 s on chest)", pattern: "push-h", equipment: "barbell", parent: "bench", ratio: 0.9, alt: "db_bench" },
  barbell_row:       { name: "Barbell Row",         pattern: "pull-h", equipment: "barbell", parent: "bench", ratio: 0.7,  alt: "db_row" },

  // Dumbbell (single-arm and single-leg work also evens out left/right differences)
  goblet_squat:          { name: "Goblet Squat",                    pattern: "quad",      equipment: "dumbbell", lower: true, parent: "squat",    ratio: 0.3 },
  db_split_squat:        { name: "DB Bulgarian Split Squat",        pattern: "quad",      equipment: "dumbbell", lower: true, parent: "squat",    ratio: 0.2,  perHand: true },
  db_walking_lunge:      { name: "DB Walking Lunge",                pattern: "quad",      equipment: "dumbbell", lower: true, parent: "squat",    ratio: 0.15, perHand: true },
  db_rdl:                { name: "DB Romanian Deadlift",            pattern: "ham",       equipment: "dumbbell", lower: true, parent: "deadlift", ratio: 0.28, perHand: true },
  db_bench:              { name: "DB Bench Press",                  pattern: "push-h",    equipment: "dumbbell", parent: "bench", ratio: 0.37, perHand: true },
  db_incline_press:      { name: "Incline DB Press",                pattern: "push-h",    equipment: "dumbbell", parent: "bench", ratio: 0.32, perHand: true },
  db_shoulder_press:     { name: "Seated DB Press (neutral grip)",  pattern: "push-v",    equipment: "dumbbell", parent: "ohp",   ratio: 0.4,  perHand: true },
  db_row:                { name: "One-Arm DB Row",                  pattern: "pull-h",    equipment: "dumbbell", parent: "bench", ratio: 0.35, perHand: true },
  chest_supported_row:   { name: "Chest-Supported DB Row",          pattern: "pull-h",    equipment: "dumbbell", parent: "bench", ratio: 0.25, perHand: true },
  db_rear_delt_fly:      { name: "DB Rear Delt Fly",                pattern: "rear-delt", equipment: "dumbbell", perHand: true },
  db_external_rotation:  { name: "Side-Lying DB External Rotation", pattern: "rear-delt", equipment: "dumbbell", perHand: true },
  lateral_raise:         { name: "DB Lateral Raise",                pattern: "side-delt", equipment: "dumbbell", perHand: true },
  db_curl:               { name: "DB Curl",                         pattern: "biceps",    equipment: "dumbbell", perHand: true },
  db_overhead_extension: { name: "DB Overhead Triceps Extension",   pattern: "triceps",   equipment: "dumbbell" },
  db_hammer_curl:        { name: "DB Hammer Curl",                  pattern: "biceps",    equipment: "dumbbell", perHand: true },
  db_fly:                { name: "DB Chest Fly",                    pattern: "push-h",    equipment: "dumbbell", perHand: true },
  db_shrug:              { name: "DB Shrug",                        pattern: "traps",     equipment: "dumbbell", perHand: true },
  db_pullover:           { name: "DB Pullover",                     pattern: "pull-v",    equipment: "dumbbell" },
  incline_db_curl:       { name: "Incline DB Curl",                 pattern: "biceps",    equipment: "dumbbell", perHand: true },

  // Cables, machines, bodyweight
  leg_press:               { name: "Leg Press",               pattern: "quad",      equipment: "machine", lower: true },
  hack_squat:              { name: "Hack Squat",              pattern: "quad",      equipment: "machine", lower: true },
  leg_curl:                { name: "Lying Leg Curl",          pattern: "ham",       equipment: "machine", lower: true },
  seated_leg_curl:         { name: "Seated Leg Curl",         pattern: "ham",       equipment: "machine", lower: true },
  seated_calf_raise:       { name: "Seated Calf Raise",       pattern: "calf",      equipment: "machine" },
  reverse_pec_deck:        { name: "Reverse Pec Deck",        pattern: "rear-delt", equipment: "machine" },
  ab_wheel:                { name: "Ab Wheel Rollout",        pattern: "core",      equipment: "bodyweight" },
  close_grip_pulldown:     { name: "Close-Grip Pulldown",     pattern: "pull-v",    equipment: "cable" },
  straight_arm_pulldown:   { name: "Straight-Arm Pulldown",   pattern: "pull-v",    equipment: "cable" },
  cable_lateral_raise:     { name: "Cable Lateral Raise",     pattern: "side-delt", equipment: "cable" },
  cable_shrug:             { name: "Cable Shrug",             pattern: "traps",     equipment: "cable" },
  cable_y_raise:           { name: "Cable Y-Raise",           pattern: "rear-delt", equipment: "cable" },
  pallof_press:            { name: "Pallof Press",            pattern: "core",      equipment: "cable" },
  cable_curl:              { name: "Cable Curl",              pattern: "biceps",    equipment: "cable" },
  overhead_cable_extension:{ name: "Overhead Cable Triceps Extension", pattern: "triceps", equipment: "cable", alt: "db_overhead_extension" },
  leg_extension:           { name: "Leg Extension",           pattern: "quad",      equipment: "machine", lower: true },
  cable_crunch:            { name: "Cable Crunch",            pattern: "core",      equipment: "cable" },
  cable_chest_fly:         { name: "Cable Chest Fly",         pattern: "push-h",    equipment: "cable", alt: "db_fly" },
  calf_raise:              { name: "Standing Calf Raise",     pattern: "calf",      equipment: "machine" },
  back_extension:          { name: "Back Extension",          pattern: "ham",       equipment: "bodyweight" },
  hanging_leg_raise:       { name: "Hanging Leg Raise",       pattern: "core",      equipment: "bodyweight" },
  lat_pulldown:            { name: "Lat Pulldown",            pattern: "pull-v",    equipment: "cable" },
  cable_row:               { name: "Seated Cable Row",        pattern: "pull-h",    equipment: "cable", alt: "chest_supported_row" },
  face_pull:               { name: "Face Pull",               pattern: "rear-delt", equipment: "cable", alt: "db_rear_delt_fly" },
  cable_external_rotation: { name: "Cable External Rotation", pattern: "rear-delt", equipment: "cable", alt: "db_external_rotation" },
  triceps_pushdown:        { name: "Triceps Pushdown",        pattern: "triceps",   equipment: "cable", alt: "db_overhead_extension" },
};

const MAIN_LIFTS = ["squat", "bench", "deadlift", "ohp"];
