/**
 * Where the W stands on the mountain. The official mark is cut off level at its feet; here every stroke runs on at its
 * own angle, in the coordinates of MARK_PATHS, until the ridge in front hides it. Only for a W with the mountain before it.
 */
export const FEET = {
  left: "M206.83 414H262.87L234.85 470.3Z",
  right: "M333.4 414H386.93L389.4 419L370 454H353.3Z",
  lines: ["M399.15 418.25L393.86 415.31L371.1 456.5L376.4 459.4Z", "M409.79 418.03L404.82 415.27L382.05 456.4L387 459.2Z"],
} as const;
export const ALL_FEET = [FEET.left, FEET.right, ...FEET.lines];
