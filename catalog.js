// Default exercises and bundled photos. No personal history is stored in the app.
const DEFAULT_CATALOG={"UPPER": ["Chest Press Machine", "Dumbbell Bench Press", "Lat Pulldown", "Wide Grip Row", "Shoulder Press", "Lateral Raises – DB", "Biceps Curl Machine", "Triceps Rope Pushdown", "Face Pull Rope"], "LOWER": ["Leg Press", "Leg Extension", "Seated Leg Curl", "Hip Adduction", "Horizontal Calf Raise", "Side Lunges", "Glute Bridge"], "CHEST & BACK": ["Dumbbell Bench Press", "Bench Press", "Chest Press Machine", "High-to-Low Chest Cable Fly", "Low-to-High Chest Cable", "Lat Pulldown", "Wide Grip Row", "Close-Grip Seated Row", "Dumbbell Row", "Lower Back Machine"], "ARMS & SHOULDERS": ["Triceps (exercise not specified)", "Shoulder Press", "Lateral Raises – DB", "Front Raises – Bar", "Reverse Pec Deck", "Preacher Curl", "Dumbbell Biceps Curl", "Biceps Curl Machine", "Triceps Rope Pushdown", "Single Arm Overhead DB Triceps Extension", "Face Pull Rope"], "CORE": ["Dead Bug", "Side Plank"], "CARDIO": ["Treadmill", "Stationary Bike", "Elliptical", "Rowing Machine", "Stair Climber"]};
const EXERCISE_IMAGES={
 'Lat Pulldown':'./assets/exercises/lat-pulldown.webp',
 'Triceps Rope Pushdown':'./assets/exercises/triceps-rope-pushdown-new.webp',
 'Dumbbell Bench Press':'./assets/exercises/dumbbell-bench-press.webp',
 'Single Arm Overhead DB Triceps Extension':'./assets/exercises/single-arm-overhead-db-triceps-extension.webp',
 'Face Pull Rope':'./assets/exercises/face-pull-rope-new.webp',
 'Low-to-High Chest Cable':'./assets/exercises/low-to-high-chest-cable.webp',
 'Dumbbell Biceps Curl':'./assets/exercises/dumbbell-curl.webp',
 'High-to-Low Chest Cable Fly':'./assets/exercises/high-to-low-chest-cable-fly.webp',
 'Reverse Pec Deck':'./assets/exercises/reverse-pec-deck.webp',
 'Wide Grip Row':'./assets/exercises/wide-grip-row.webp', // Lat Bar; also replaces the former generic Seated Row name
 'Close-Grip Seated Row':'./assets/exercises/close-grip-seated-row-new.webp',
 'Lateral Raises – DB':'./assets/exercises/dumbbell-lateral-raise.webp',
 'Side Lunges':'./assets/exercises/side-lunges.webp',
 'Preacher Curl':'./assets/exercises/preacher-curl-machine.webp',
 'Hip Adduction':'./assets/exercises/hip-adduction.webp',
 'Chest Press Machine':'./assets/exercises/chest-press.webp',
 'Lower Back Machine':'./assets/exercises/back-extension.webp',
 'Leg Press':'./assets/exercises/leg-press-horizontal.webp',
 'Seated Leg Curl':'./assets/exercises/seated-leg-curl-machine.webp',
 'Dumbbell Row':'./assets/exercises/dumbbell-row.webp',
 'Side Plank':'./assets/exercises/side-plank.webp',
 'Treadmill':'./assets/exercises/treadmill.webp',
 'Biceps Curl Machine':'./assets/exercises/biceps-curl-machine.webp',
 'Dead Bug':'./assets/exercises/dead-bug.webp',
};
// Old photo files that were on the wrong exercise, and what replaces them.
const REMAP={"./assets/exercises/leg-press.webp": "./assets/exercises/leg-press-horizontal.webp", "./assets/exercises/seated-leg-curl.webp": "./assets/exercises/seated-leg-curl-machine.webp", "./assets/exercises/chest-press-machine.webp": "./assets/exercises/chest-press.webp", "./assets/exercises/lower-back-machine.webp": "./assets/exercises/back-extension.webp", "./assets/exercises/dumbbell-biceps-curl-new.webp": "./assets/exercises/dumbbell-curl.webp", "./assets/exercises/leg-extension-new.webp": "", "./assets/exercises/horizontal-calf-raise.webp": ""};
