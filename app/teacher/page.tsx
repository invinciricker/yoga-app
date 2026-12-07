/**
 * Her page, from the teacher's phone (Phase 12, docs/phases/phase-12.md): what the billboard and
 * "Meet Maria" show. Her photo, her name and the line under it, the words about her, "Why yoga"
 * (up to six reasons, each with a small picture), her classes (day, times, name, level), where they
 * are, the price, and how to reach her. Every field but her name may stay empty.
 */
import { ChevronLeft, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useContent } from '@/content/store';
import { tick } from '@/lib/haptics';
import { routes, useBack } from '@/lib/nav';
import {
  BENEFIT_ICONS,
  LIMITS,
  pageFormFrom,
  pageProblems,
  pageRequest,
  problemLine,
  SendBlock,
  TeacherOnly,
  usePhoto,
  useSend,
  WEEKDAYS,
  type BenefitRow,
  type ClassRow,
  type PageForm,
} from '@/posting';
import { strings } from '@/strings';
import { space } from '@/theme';
import { Arrive, Button, Card, ChoiceChips, FormField, IconButton, LoadingPage, Overline, PhotoField, Screen, size, Text } from '@/ui';

const words = strings.posting;

export default function PageFormScreen() {
  return (
    <TeacherOnly>
      <WhenLoaded />
    </TeacherOnly>
  );
}

/** Her page as the content has it, once the content is there. */
function WhenLoaded() {
  const status = useContent((s) => s.status);
  return status === 'loading' ? <LoadingPage /> : <PageFormPage />;
}

function PageFormPage() {
  const back = useBack(routes.teacherPosts);
  // Filled once, when the page opens: later downloads never overwrite what is being typed.
  const [form, setForm] = useState<PageForm>(() => {
    const { content } = useContent.getState();
    return pageFormFrom(content.studio, content.site.teacherFirstName);
  });
  const [tried, setTried] = useState(false);
  const { busy, failure, run } = useSend(back);
  const photo = usePhoto(form.photo, (next) => setForm((f) => ({ ...f, photo: next(f.photo) })));

  const set =
    <K extends keyof PageForm>(key: K) =>
    (value: PageForm[K]) =>
      setForm((f) => ({ ...f, [key]: value }));
  const setBenefit = (i: number, change: Partial<BenefitRow>) =>
    setForm((f) => ({ ...f, benefits: f.benefits.map((b, j) => (j === i ? { ...b, ...change } : b)) }));
  const setClass = (i: number, change: Partial<ClassRow>) =>
    setForm((f) => ({ ...f, classes: f.classes.map((c, j) => (j === i ? { ...c, ...change } : c)) }));

  const problems = pageProblems(form);
  const problem = (key: string) => problemLine(problems, key, tried);

  const sendIt = () => {
    tick();
    const request = pageRequest(form);
    setTried(true);
    if (!request) return;
    void run(request, { what: 'page', how: 'change', title: form.name.trim() }, 'page');
  };

  return (
    <Screen keyboard contentStyle={styles.sections}>
      <Arrive index={0} style={styles.header}>
        <IconButton icon={ChevronLeft} accessibilityLabel={strings.common.back} onPress={back} />
        <View style={styles.titles}>
          <Overline>{words.overline}</Overline>
          <Text variant="h1" accessibilityRole="header">
            {words.pageTitle}
          </Text>
        </View>
      </Arrive>

      <Arrive index={1} style={styles.block}>
        <PhotoField
          label={words.portrait}
          photo={photo.shown}
          aura="candle"
          imagePosition="top"
          chooseLabel={words.choosePhoto}
          changeLabel={words.changePhoto}
          removeLabel={words.removePhoto}
          onChoose={() => void photo.choose()}
          onRemove={photo.remove}
          busy={photo.busy}
          busyLine={words.photoBusy}
          line={photo.failed ? words.photoFailed : undefined}
          alt={{
            label: words.photoAlt,
            hint: words.photoAltHint,
            value: form.photo.state === 'none' ? '' : form.photo.alt,
            onChangeText: (alt) => setForm((f) => (f.photo.state === 'none' ? f : { ...f, photo: { ...f.photo, alt } })),
            problem: problem('photoAlt'),
            maxLength: LIMITS.alt,
          }}
        />
        <FormField label={words.name} value={form.name} onChangeText={set('name')} maxLength={LIMITS.name} problem={problem('name')} />
        <FormField
          label={words.tagline}
          hint={words.taglineHint}
          value={form.tagline}
          onChangeText={set('tagline')}
          maxLength={LIMITS.tagline}
          problem={problem('tagline')}
        />
        <FormField
          kind="long"
          lines={size.formLines.long}
          label={words.aboutYou}
          hint={words.aboutYouHint}
          value={form.text}
          onChangeText={set('text')}
          maxLength={LIMITS.text}
          problem={problem('text')}
        />
      </Arrive>

      <Arrive index={2} style={styles.block}>
        <View style={styles.titles}>
          <Text variant="h3" accessibilityRole="header">
            {words.benefits}
          </Text>
          <Text variant="meta" color="text.muted">
            {words.benefitsHint}
          </Text>
        </View>
        {form.benefits.map((benefit, i) => (
          <Card key={i} style={styles.row}>
            <Text variant="overline" color="text.muted">
              {words.benefitRow(i + 1)}
            </Text>
            <ChoiceChips
              label={words.benefitIcon}
              options={BENEFIT_ICONS}
              labelOf={(icon) => words.icons[icon]}
              selected={[benefit.icon]}
              onToggle={(icon) => {
                tick();
                setBenefit(i, { icon });
              }}
            />
            <FormField
              label={words.benefitTitle}
              value={benefit.title}
              onChangeText={(title) => setBenefit(i, { title })}
              maxLength={LIMITS.benefitTitle}
              problem={problem(`benefits.${i}.title`)}
            />
            <FormField
              kind="long"
              lines={size.formLines.short}
              label={words.benefitText}
              value={benefit.text}
              onChangeText={(text) => setBenefit(i, { text })}
              maxLength={LIMITS.benefitText}
              problem={problem(`benefits.${i}.text`)}
            />
            <Button
              kind="quiet"
              small
              label={words.removeBenefit(i + 1)}
              onPress={() => setForm((f) => ({ ...f, benefits: f.benefits.filter((_, j) => j !== i) }))}
              style={styles.start}
            />
          </Card>
        ))}
        {form.benefits.length < LIMITS.benefits ? (
          <Button
            kind="ghost"
            small
            icon={Plus}
            label={words.addBenefit}
            onPress={() => setForm((f) => ({ ...f, benefits: [...f.benefits, { icon: 'leaf', title: '', text: '' }] }))}
            style={styles.start}
          />
        ) : null}
      </Arrive>

      <Arrive index={3} style={styles.block}>
        <Text variant="h3" accessibilityRole="header">
          {words.classes}
        </Text>
        {form.classes.map((one, i) => (
          <Card key={i} style={styles.row}>
            <Text variant="overline" color="text.muted">
              {words.classRow(i + 1)}
            </Text>
            <ChoiceChips
              label={words.classDay}
              options={WEEKDAYS}
              labelOf={(day) => words.days[day]}
              selected={[one.day]}
              onToggle={(day) => {
                tick();
                setClass(i, { day });
              }}
            />
            <View style={styles.times}>
              <View style={styles.time}>
                <FormField
                  kind="time"
                  label={words.classStart}
                  hint={words.timeHint}
                  value={one.start}
                  onChangeText={(start) => setClass(i, { start })}
                  problem={problem(`classes.${i}.start`)}
                />
              </View>
              <View style={styles.time}>
                <FormField kind="time" label={words.classEnd} value={one.end} onChangeText={(end) => setClass(i, { end })} problem={problem(`classes.${i}.end`)} />
              </View>
            </View>
            <FormField
              label={words.className}
              value={one.name}
              onChangeText={(name) => setClass(i, { name })}
              maxLength={LIMITS.className}
              problem={problem(`classes.${i}.name`)}
            />
            <FormField
              label={words.classLevel}
              hint={words.classLevelHint}
              value={one.level}
              onChangeText={(level) => setClass(i, { level })}
              maxLength={LIMITS.classLevel}
              problem={problem(`classes.${i}.level`)}
            />
            <Button
              kind="quiet"
              small
              label={words.removeClass(i + 1)}
              onPress={() => setForm((f) => ({ ...f, classes: f.classes.filter((_, j) => j !== i) }))}
              style={styles.start}
            />
          </Card>
        ))}
        {form.classes.length < LIMITS.classes ? (
          <Button
            kind="ghost"
            small
            icon={Plus}
            label={words.addClass}
            // A new class starts as a copy of the one before (often the same class, another day).
            onPress={() =>
              setForm((f) => {
                const last = f.classes[f.classes.length - 1];
                const next: ClassRow = last ? { ...last } : { day: 'mon', start: '', end: '', name: '', level: '' };
                return { ...f, classes: [...f.classes, next] };
              })
            }
            style={styles.start}
          />
        ) : null}
      </Arrive>

      <Arrive index={4} style={styles.block}>
        <Text variant="h3" accessibilityRole="header">
          {words.place}
        </Text>
        <FormField label={words.placeName} value={form.placeName} onChangeText={set('placeName')} maxLength={LIMITS.placeName} problem={problem('placeName')} />
        <FormField label={words.address} value={form.address} onChangeText={set('address')} maxLength={LIMITS.address} problem={problem('address')} />
        <FormField kind="url" label={words.mapsUrl} hint={words.mapsUrlHint} value={form.mapsUrl} onChangeText={set('mapsUrl')} problem={problem('mapsUrl')} />
        <FormField kind="long" lines={size.formLines.short} label={words.pricing} value={form.pricing} onChangeText={set('pricing')} maxLength={LIMITS.pricing} problem={problem('pricing')} />
      </Arrive>

      <Arrive index={5} style={styles.block}>
        <Text variant="h3" accessibilityRole="header">
          {words.contact}
        </Text>
        <FormField kind="phone" label={words.whatsapp} hint={words.phoneHint} value={form.whatsapp} onChangeText={set('whatsapp')} problem={problem('whatsapp')} />
        <FormField kind="phone" label={words.phone} value={form.phone} onChangeText={set('phone')} problem={problem('phone')} />
        <FormField kind="url" label={words.instagram} value={form.instagram} onChangeText={set('instagram')} problem={problem('instagram')} />
        <FormField kind="email" label={words.email} value={form.email} onChangeText={set('email')} problem={problem('email')} />
        <FormField kind="url" label={words.website} value={form.website} onChangeText={set('website')} problem={problem('website')} />
        <SendBlock label={words.savePage} onSend={sendIt} busy={busy} fixFirst={tried && Object.keys(problems).length > 0} failure={failure} />
      </Arrive>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: { gap: space.xxl },
  header: { gap: space.xl },
  titles: { gap: space.xs },
  block: { gap: space.xl },
  row: { gap: space.md },
  start: { alignSelf: 'flex-start' },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  // Two times side by side; on a narrow screen or with large text, one under the other.
  time: { flexGrow: 1, flexBasis: size.formTime },
});
