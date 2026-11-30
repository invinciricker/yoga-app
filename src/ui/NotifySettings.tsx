/**
 * NotifySettings (Phase 10): the rows of You → Notifications, in one card.
 *
 *   Daily nudge              a switch. Off: "Once a day, at a time you choose." On: "Around {time},
 *                            only on days you have not practised yet."
 *   Time                     only while the nudge is on: the time, written as the phone writes it,
 *                            opening the phone's own time picker
 *   New from {teacher}       a switch, only when news can be offered. Its line, or "Not in this
 *                            build yet." in a build without Firebase (the switch then stays off)
 * Under the card, when the phone blocks the app's notifications: its line and "Open settings".
 *
 * Drawn from props, so the gallery shows every state. Words from src/strings.ts.
 */
import { StyleSheet, View } from 'react-native';

import { strings } from '@/strings';
import { space } from '@/theme';

import { Button } from './Button';
import { ListCard } from './ListCard';
import { SettingsRow } from './SettingsRow';
import { Text } from './Text';

export type NotifySettingsProps = {
  nudge: boolean;
  /** The nudge's time, as the phone writes it ("19:00", "7:00 PM"). */
  time: string;
  onNudge: (on: boolean) => void;
  onTime: () => void;
  /** News from the teacher, when it can be offered (the backend set up, never on the web). */
  news?: { on: boolean; teacher: string; notInBuild: boolean; onChange: (on: boolean) => void };
  /** The phone blocks this app's notifications. */
  blocked: boolean;
  onOpenSettings: () => void;
};

export function NotifySettings({ nudge, time, onNudge, onTime, news, blocked, onOpenSettings }: NotifySettingsProps) {
  const n = strings.notify;
  return (
    <View style={styles.block}>
      <ListCard>
        <SettingsRow label={n.nudge} line={nudge ? n.nudgeOn(time) : n.nudgeOff} value={nudge} onValueChange={onNudge} />
        {nudge ? <SettingsRow label={n.time} detail={time} accessibilityHint={n.timeHint} onPress={onTime} /> : null}
        {news ? (
          <SettingsRow
            label={n.news(news.teacher)}
            line={news.notInBuild ? n.notInBuild : n.newsLine(news.teacher)}
            value={news.on && !news.notInBuild}
            onValueChange={news.onChange}
          />
        ) : null}
      </ListCard>
      {blocked ? (
        <View>
          <Text variant="meta" color="text.secondary">
            {n.blocked}
          </Text>
          <Button kind="quiet" label={n.openSettings} onPress={onOpenSettings} style={styles.settings} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.md },
  // The quiet button's words line up with the text above.
  settings: { alignSelf: 'flex-start', marginLeft: -space.md },
});
