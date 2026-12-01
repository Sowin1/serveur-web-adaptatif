/**
 * Tells if the battery is going down.
 * A drop is expected when the battery is not charging and the last value
 * is lower than the first one. With fewer than 2 values, there is not enough
 * data to decide, so the answer is false.
 *
 * @param samples Battery percentages, oldest first
 * @param charging True if the battery is charging
 * @returns True if a drop is expected
 */
export function isBatteryDropping(
  samples: number[],
  charging: boolean,
): boolean {
  if (charging) return false;
  if (samples.length < 2) return false;
  return samples[samples.length - 1] < samples[0];
}
