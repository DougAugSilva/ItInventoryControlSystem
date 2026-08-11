// Fixed-order categorical palette (8 hues), chosen for maximum distinguishability between
// adjacent slices — deliberately not limited to the site's blue/red theme, since a pie chart
// needs every slice to read apart from its neighbors at a glance.
export const CATEGORICAL_COLORS = [
  '#2a78d6', // blue
  '#eb6834', // orange
  '#1baf7a', // aqua
  '#eda100', // yellow
  '#e87ba4', // magenta
  '#008300', // green
  '#4a3aa7', // violet
  '#e34948', // red
];

export const OTHER_COLOR = '#9c9992';

// Assigns each label a color from the fixed palette, in a stable order (alphabetical) —
// so a given label always maps to the same color regardless of sort/render order, and colors
// don't shift around when the underlying counts change.
export function assignColors(labels) {
  const sorted = [...labels].sort((a, b) => a.localeCompare(b));
  const map = new Map();
  sorted.forEach((label, index) => {
    map.set(label, CATEGORICAL_COLORS[index % CATEGORICAL_COLORS.length]);
  });
  return map;
}
