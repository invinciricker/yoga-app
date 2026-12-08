/**
 * Teacher sign in (Phase 9): Maria's email and password, at the bottom of You. Students never need
 * it. Works on a phone and in the web preview, so Maria can read her totals in any browser.
 *
 * Wrong details, no connection, or an account that is not a teacher's: one calm sentence under the
 * fields, which keep what was typed. Signed in as a teacher: this page is replaced by "Your posts"
 * (Phase 12; back then leads to You). Opened again from a form whose sign-in had ended
 * (?then=back), it goes back to that form, with what was typed in it.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';

import { signIn, type SignInResult } from '@/backend';
import { useContent } from '@/content/store';
import { tick } from '@/lib/haptics';
import { routes, useBack } from '@/lib/nav';
import { strings } from '@/strings';
import { space } from '@/theme';
import { Arrive, Button, IconButton, Screen, Text, TextField } from '@/ui';

/** The sentence for each way a sign-in can fail. */
const problems: Record<Exclude<SignInResult, 'ok'>, string> = {
  wrong: strings.teacher.wrong,
  offline: strings.teacher.offline,
  notTeacher: strings.teacher.notTeacher,
};

export default function TeacherSignInScreen() {
  const router = useRouter();
  const back = useBack(routes.me);
  const { then } = useLocalSearchParams<{ then?: string }>();
  const teacher = useContent((s) => s.content.site.teacherFirstName);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);

  const ready = email.trim() !== '' && password !== '' && !busy;
  const submit = async () => {
    if (!ready) return;
    tick();
    setBusy(true);
    setProblem(undefined);
    const result = await signIn(email, password);
    setBusy(false);
    if (result !== 'ok') setProblem(problems[result]);
    else if (then === 'back' && router.canGoBack()) router.back();
    else router.replace(routes.teacherPosts);
  };

  return (
    <Screen keyboard contentStyle={styles.sections}>
      <Arrive index={0} style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel={strings.common.back} onPress={back} />
        <Text variant="h1" accessibilityRole="header">
          {strings.teacher.signInTitle}
        </Text>
        <Text variant="bodyLarge" color="text.secondary">
          {strings.teacher.signInSentence(teacher)}
        </Text>
      </Arrive>

      <Arrive index={1} style={styles.form}>
        <TextField
          kind="email"
          label={strings.teacher.email}
          value={email}
          onChangeText={setEmail}
          returnKeyType="next"
          onSubmitEditing={() => passwordField.current?.focus()}
        />
        <TextField
          ref={passwordField}
          kind="password"
          label={strings.teacher.password}
          value={password}
          onChangeText={setPassword}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        {/* Read out when it appears. */}
        <View accessibilityLiveRegion="polite" aria-live="polite">
          {problem ? (
            <Text variant="body" color="text.primary">
              {problem}
            </Text>
          ) : null}
        </View>
        <Button label={strings.teacher.signIn} onPress={() => void submit()} disabled={!ready} />
      </Arrive>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xxl },
  header: { gap: space.xl },
  form: { gap: space.lg },
});
