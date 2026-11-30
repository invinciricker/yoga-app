/**
 * The phone's own time picker (Phase 10: the time of the daily nudge). Android shows its clock in a
 * dialog, 12- or 24-hour as the phone is set. Answers the chosen time, or undefined when the person
 * closes it without choosing. Its web twin (timePicker.web.ts) has none.
 */
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

export type ClockTime = { hour: number; minute: number };

export function pickTime(current: ClockTime): Promise<ClockTime | undefined> {
  return new Promise((resolve) => {
    const value = new Date();
    value.setHours(current.hour, current.minute, 0, 0);
    try {
      DateTimePickerAndroid.open({
        value,
        mode: 'time',
        // No is24Hour: the picker follows the phone's own 12- or 24-hour setting.
        onChange: (event, date) => {
          resolve(event.type === 'set' && date ? { hour: date.getHours(), minute: date.getMinutes() } : undefined);
        },
        onError: () => resolve(undefined),
      });
    } catch {
      resolve(undefined);
    }
  });
}
