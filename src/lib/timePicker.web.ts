/**
 * The web twin of timePicker.ts: the web preview has no time picker (and no notifications).
 */
export type ClockTime = { hour: number; minute: number };

export async function pickTime(): Promise<ClockTime | undefined> {
  return undefined;
}
