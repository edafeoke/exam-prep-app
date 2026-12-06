/**
 * Brand colours. Screens read these through `color` in `./theme`, which adds
 * semantic aliases; this module stays for existing imports.
 */
export const homePalette = {
  canvas: '#F4F6EE',
  paper: '#FFFFFF',
  ink: '#183025',
  muted: '#4D6559',
  line: '#E0E7DA',
  forest: '#22794F',
  // Same as forest: the app uses one green everywhere.
  green: '#22794F',
  paleGreen: '#E5F1E6',
  gold: '#F5C65D',
  paleGold: '#FFF1D1',
  warmInk: '#8B441E',
} as const;
