// Samples are battery percentages, oldest first.
// A drop is expected when the battery is not charging
// and the last value is lower than the first one.
export function isBatteryDropping(
  samples: number[],
  charging: boolean,
): boolean {
  if (charging) return false;
  if (samples.length < 2) return false;
  return samples[samples.length - 1] < samples[0];
}
