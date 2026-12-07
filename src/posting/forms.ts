/**
 * The teacher's forms (Phase 12), as plain data: filled from the downloaded content when a post is
 * changed, checked field by field while she types, and turned into the request the server function
 * takes (supabase/functions/teacher-post/lib/contract.ts). Pure: the screens in app/teacher/ only
 * draw these and send what `...Request` gives.
 *
 * Her text travels as she typed it: the server makes it Markdown. When she changes a post written
 * before (with headings or bold), the form shows its words as plain text, and the text is sent only
 * if she changed it, so a post is never flattened by changing only its title.
 */
import type { Block, ContentFile, Image } from '../../shared/content-schema';
import {
  BENEFIT_ICONS,
  clockPattern,
  FOCUS,
  flowAtPattern,
  instagramPattern,
  LEVELS,
  LIMITS,
  phonePattern,
  postRequest,
  WEEKDAYS,
  youtubeId,
  type PhotoChange,
  type PostRequest,
} from '../../supabase/functions/teacher-post/lib/contract.ts';

export type Level = (typeof LEVELS)[number];
export type Focus = (typeof FOCUS)[number];
export type Weekday = (typeof WEEKDAYS)[number];
export type BenefitIcon = (typeof BENEFIT_ICONS)[number];
export type LessonItem = ContentFile['lessons'][number];
export type EntryItem = ContentFile['journal'][number];
export type StudioItem = ContentFile['studio'];

/** Why a field cannot be sent yet. The screens turn it into a sentence (strings.posting.problems). */
export type FieldProblem =
  | { why: 'required' | 'level' | 'minutes' | 'focus' | 'youtube' | 'time' | 'clock' | 'phone' | 'instagram' | 'email' | 'url' | 'alt' | 'props' }
  | { why: 'tooLong'; max: number };
export type Problems = Record<string, FieldProblem>;

/** The photo of a form: none, the one the post already has, or one just picked and shrunk. */
export type FormPhoto =
  | { state: 'none' }
  | { state: 'kept'; image: Image; alt: string; altBefore: string }
  | { state: 'picked'; uri: string; jpeg: string; width: number; height: number; alt: string };

// ------------------------------------------------------------------ text
/** A post's text as plain words for the form: paragraphs, and lists as lines starting with "- ". */
export function textFromBlocks(blocks: readonly Block[]): string {
  const words = (spans: readonly { text: string }[]) => spans.map((s) => s.text).join('');
  return blocks
    .flatMap((b): string[] => {
      switch (b.type) {
        case 'heading':
          return [b.text];
        case 'paragraph':
        case 'quote':
          return [words(b.spans)];
        case 'list':
          return [b.items.map((item) => `- ${words(item)}`).join('\n')];
        default:
          return []; // a picture inside the text stays out of the form
      }
    })
    .filter((t) => t.trim() !== '')
    .join('\n\n');
}

// ------------------------------------------------------------------ small checks
const length = (problems: Problems, key: string, value: string, max: number, required: boolean) => {
  const v = value.trim();
  if (required && v === '') problems[key] = { why: 'required' };
  else if (v.length > max) problems[key] = { why: 'tooLong', max };
};
const orNull = (value: string) => (value.trim() === '' ? null : value.trim());

/** "+254 712 345-678" → "+254712345678"; anything that is not a number with its country code stays as typed. */
export function cleanPhone(value: string): string {
  const v = value.trim();
  const digits = v.replace(/[\s().-]/g, '');
  return /^\+\d+$/.test(digits) ? digits : v;
}
/** "@maria.yoga" or "instagram.com/maria.yoga/" → "maria.yoga". */
export function cleanInstagram(value: string): string {
  return value
    .trim()
    .replace(/^@/, '')
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '')
    .replace(/[/?#].*$/, '');
}
/** "6:30", "18.30" or "18h30" → "06:30", "18:30": the clock of a class. */
export function cleanClock(value: string): string {
  const v = value.trim();
  const m = /^(\d{1,2})[:.,hH](\d{2})$/.exec(v);
  return m ? `${m[1]!.padStart(2, '0')}:${m[2]}` : v;
}
/** "3.45" → "3:45": a time in the video. */
export function cleanAt(value: string): string {
  return value.trim().replace(/[.,]/g, ':');
}
/** "Mat, blanket, two blocks" → ["Mat", "blanket", "two blocks"]. */
export function propsFrom(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((p) => p.trim())
    .filter((p) => p !== '');
}
/** "www.example.com" → "https://www.example.com". */
export function cleanUrl(value: string): string {
  const v = value.trim();
  if (v === '' || /^https?:\/\//i.test(v)) return v;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(v) ? `https://${v}` : v;
}
const isUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
};
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** The photo's part of a request. */
function photoChange(photo: FormPhoto): PhotoChange {
  if (photo.state === 'picked') return { do: 'new', jpeg: photo.jpeg, alt: photo.alt.trim() };
  if (photo.state === 'kept') return photo.alt.trim() !== photo.altBefore ? { do: 'keep', alt: photo.alt.trim() } : { do: 'keep' };
  return { do: 'none' };
}
function photoProblems(problems: Problems, photo: FormPhoto): void {
  if (photo.state === 'none') return;
  if (photo.alt.trim() === '') problems.photoAlt = { why: 'alt' };
  else if (photo.alt.trim().length > LIMITS.alt) problems.photoAlt = { why: 'tooLong', max: LIMITS.alt };
}
function photoFrom(image: Image | undefined): FormPhoto {
  return image ? { state: 'kept', image, alt: image.alt, altBefore: image.alt } : { state: 'none' };
}

/** The request, checked once more against the contract (it should never fail after the form's checks). */
function checked(request: PostRequest): PostRequest | undefined {
  const parsed = postRequest.safeParse(request);
  return parsed.success ? parsed.data : undefined;
}

// ------------------------------------------------------------------ a lesson
export type FlowRow = { at: string; name: string; note: string };
export type LessonForm = {
  /** Undefined for a new lesson. */
  slug?: string;
  title: string;
  summary: string;
  level?: Level;
  minutes: string;
  focus: Focus[];
  /** The YouTube link as pasted. */
  link: string;
  /** What people need, separated by commas: "Mat, blanket". */
  props: string;
  flow: FlowRow[];
  note: string;
  text: string;
  /** The text when the form opened: sent only when it changed. */
  textBefore: string;
  notify: boolean;
  photo: FormPhoto;
};

export function newLessonForm(): LessonForm {
  return { title: '', summary: '', minutes: '', focus: [], link: '', props: '', flow: [], note: '', text: '', textBefore: '', notify: true, photo: { state: 'none' } };
}

export function lessonFormFrom(lesson: LessonItem): LessonForm {
  const text = textFromBlocks(lesson.body);
  return {
    slug: lesson.slug,
    title: lesson.title,
    summary: lesson.summary,
    level: lesson.level,
    minutes: String(lesson.minutes),
    focus: lesson.focus.filter((f): f is Focus => (FOCUS as readonly string[]).includes(f)),
    link: lesson.video?.provider === 'youtube' ? `https://youtu.be/${lesson.video.id}` : '',
    props: lesson.props.join(', '),
    flow: lesson.flow.map((s) => ({ at: s.at ?? '', name: s.name, note: s.note ?? '' })),
    note: lesson.note ?? '',
    text,
    textBefore: text,
    notify: false,
    photo: photoFrom(lesson.cover),
  };
}

/** Rows of the flow with nothing written in them are left out. */
const isFilled = (r: FlowRow) => r.at.trim() !== '' || r.name.trim() !== '' || r.note.trim() !== '';
const filledFlow = (flow: readonly FlowRow[]) => flow.filter(isFilled);

export function lessonProblems(form: LessonForm): Problems {
  const problems: Problems = {};
  length(problems, 'title', form.title, LIMITS.title, true);
  length(problems, 'summary', form.summary, LIMITS.summary, true);
  if (!form.level) problems.level = { why: 'level' };
  const minutes = Number(form.minutes.trim());
  if (!/^\d+$/.test(form.minutes.trim()) || minutes < 1 || minutes > LIMITS.minutes) problems.minutes = { why: 'minutes' };
  if (form.focus.length < 1 || form.focus.length > LIMITS.focus) problems.focus = { why: 'focus' };
  if (form.link.trim() !== '' && !youtubeId(form.link)) problems.link = { why: 'youtube' };
  const props = propsFrom(form.props);
  if (props.length > LIMITS.props || props.some((p) => p.length > LIMITS.prop)) problems.props = { why: 'props' };
  if (form.flow.length > LIMITS.flow) problems.flow = { why: 'tooLong', max: LIMITS.flow };
  form.flow.forEach((row, i) => {
    if (!isFilled(row)) return;
    length(problems, `flow.${i}.name`, row.name, LIMITS.flowName, true);
    if (row.at.trim() !== '' && !flowAtPattern.test(cleanAt(row.at))) problems[`flow.${i}.at`] = { why: 'time' };
    length(problems, `flow.${i}.note`, row.note, LIMITS.flowNote, false);
  });
  length(problems, 'note', form.note, LIMITS.note, false);
  length(problems, 'text', form.text, LIMITS.text, false);
  photoProblems(problems, form.photo);
  return problems;
}

export function lessonRequest(form: LessonForm): PostRequest | undefined {
  if (Object.keys(lessonProblems(form)).length > 0 || !form.level) return undefined;
  return checked({
    action: 'lesson',
    ...(form.slug ? { slug: form.slug } : {}),
    fields: {
      title: form.title.trim(),
      summary: form.summary.trim(),
      level: form.level,
      minutes: Number(form.minutes.trim()),
      focus: form.focus,
      youtube: form.link.trim() === '' ? null : (youtubeId(form.link) ?? null),
      props: propsFrom(form.props),
      flow: filledFlow(form.flow).map((r) => ({ at: orNull(cleanAt(r.at)), name: r.name.trim(), note: orNull(r.note) })),
      note: orNull(form.note),
      // A change never announces again; a new lesson asks.
      ...(form.slug ? {} : { notify: form.notify }),
    },
    ...(form.slug && form.text === form.textBefore ? {} : { text: form.text }),
    photo: photoChange(form.photo),
  });
}

// ------------------------------------------------------------------ a tip or a note
export type EntryForm = {
  slug?: string;
  kind: 'tip' | 'note';
  title: string;
  summary: string;
  quote: string;
  text: string;
  textBefore: string;
  notify: boolean;
  photo: FormPhoto;
};

export function newEntryForm(kind: 'tip' | 'note' = 'tip'): EntryForm {
  return { kind, title: '', summary: '', quote: '', text: '', textBefore: '', notify: kind === 'note', photo: { state: 'none' } };
}

export function entryFormFrom(entry: EntryItem): EntryForm {
  const text = textFromBlocks(entry.body);
  return {
    slug: entry.slug,
    kind: entry.kind,
    title: entry.title,
    summary: entry.summary,
    quote: entry.quote ?? '',
    text,
    textBefore: text,
    notify: false,
    photo: photoFrom(entry.cover),
  };
}

export function entryProblems(form: EntryForm): Problems {
  const problems: Problems = {};
  length(problems, 'title', form.title, LIMITS.title, true);
  length(problems, 'summary', form.summary, LIMITS.summary, true);
  length(problems, 'quote', form.quote, LIMITS.quote, false);
  length(problems, 'text', form.text, LIMITS.text, true);
  photoProblems(problems, form.photo);
  return problems;
}

export function entryRequest(form: EntryForm): PostRequest | undefined {
  if (Object.keys(entryProblems(form)).length > 0) return undefined;
  return checked({
    action: 'entry',
    ...(form.slug ? { slug: form.slug } : {}),
    fields: {
      kind: form.kind,
      title: form.title.trim(),
      summary: form.summary.trim(),
      quote: orNull(form.quote),
      ...(form.slug ? {} : { notify: form.notify }),
    },
    ...(form.slug && form.text === form.textBefore ? {} : { text: form.text }),
    photo: photoChange(form.photo),
  });
}

// ------------------------------------------------------------------ Maria's page
export type BenefitRow = { icon: BenefitIcon; title: string; text: string };
export type ClassRow = { day: Weekday; start: string; end: string; name: string; level: string };
export type PageForm = {
  name: string;
  tagline: string;
  text: string;
  textBefore: string;
  benefits: BenefitRow[];
  classes: ClassRow[];
  placeName: string;
  address: string;
  mapsUrl: string;
  pricing: string;
  whatsapp: string;
  phone: string;
  instagram: string;
  email: string;
  website: string;
  photo: FormPhoto;
};

export function pageFormFrom(studio: StudioItem, teacherFirstName: string): PageForm {
  const text = textFromBlocks(studio.body);
  return {
    name: studio.name || teacherFirstName,
    tagline: studio.tagline ?? '',
    text,
    textBefore: text,
    benefits: studio.benefits.map((b) => ({
      icon: (BENEFIT_ICONS as readonly string[]).includes(b.icon) ? (b.icon as BenefitIcon) : 'leaf',
      title: b.title,
      text: b.text,
    })),
    classes: studio.classes.map((c) => ({ day: c.day, start: c.start, end: c.end ?? '', name: c.name, level: c.level ?? '' })),
    placeName: studio.location?.name ?? '',
    address: studio.location?.address ?? '',
    mapsUrl: studio.location?.mapsUrl ?? '',
    pricing: studio.pricing ?? '',
    whatsapp: studio.contact.whatsapp ?? '',
    phone: studio.contact.phone ?? '',
    instagram: studio.contact.instagram ?? '',
    email: studio.contact.email ?? '',
    website: studio.contact.website ?? '',
    photo: photoFrom(studio.portrait),
  };
}

export function pageProblems(form: PageForm): Problems {
  const problems: Problems = {};
  length(problems, 'name', form.name, LIMITS.name, true);
  length(problems, 'tagline', form.tagline, LIMITS.tagline, false);
  length(problems, 'text', form.text, LIMITS.text, false);
  form.benefits.forEach((b, i) => {
    length(problems, `benefits.${i}.title`, b.title, LIMITS.benefitTitle, true);
    length(problems, `benefits.${i}.text`, b.text, LIMITS.benefitText, true);
  });
  form.classes.forEach((c, i) => {
    if (!clockPattern.test(cleanClock(c.start))) problems[`classes.${i}.start`] = { why: 'clock' };
    if (c.end.trim() !== '' && !clockPattern.test(cleanClock(c.end))) problems[`classes.${i}.end`] = { why: 'clock' };
    length(problems, `classes.${i}.name`, c.name, LIMITS.className, true);
    length(problems, `classes.${i}.level`, c.level, LIMITS.classLevel, false);
  });
  // A place needs both its name and its address; the map's link is optional.
  const place = form.placeName.trim() !== '' || form.address.trim() !== '' || form.mapsUrl.trim() !== '';
  if (place) {
    length(problems, 'placeName', form.placeName, LIMITS.placeName, true);
    length(problems, 'address', form.address, LIMITS.address, true);
    if (form.mapsUrl.trim() !== '' && !isUrl(cleanUrl(form.mapsUrl))) problems.mapsUrl = { why: 'url' };
  }
  length(problems, 'pricing', form.pricing, LIMITS.pricing, false);
  if (form.whatsapp.trim() !== '' && !phonePattern.test(cleanPhone(form.whatsapp))) problems.whatsapp = { why: 'phone' };
  if (form.phone.trim() !== '' && !phonePattern.test(cleanPhone(form.phone))) problems.phone = { why: 'phone' };
  if (form.instagram.trim() !== '' && !instagramPattern.test(cleanInstagram(form.instagram))) problems.instagram = { why: 'instagram' };
  if (form.email.trim() !== '' && !isEmail(form.email.trim())) problems.email = { why: 'email' };
  if (form.website.trim() !== '' && !isUrl(cleanUrl(form.website))) problems.website = { why: 'url' };
  photoProblems(problems, form.photo);
  return problems;
}

export function pageRequest(form: PageForm): PostRequest | undefined {
  if (Object.keys(pageProblems(form)).length > 0) return undefined;
  const place = form.placeName.trim() !== '' || form.address.trim() !== '';
  return checked({
    action: 'page',
    fields: {
      name: form.name.trim(),
      tagline: orNull(form.tagline),
      benefits: form.benefits.map((b) => ({ icon: b.icon, title: b.title.trim(), text: b.text.trim() })),
      classes: form.classes.map((c) => ({
        day: c.day,
        start: cleanClock(c.start),
        end: orNull(cleanClock(c.end)),
        name: c.name.trim(),
        level: orNull(c.level),
      })),
      location: place ? { name: form.placeName.trim(), address: form.address.trim(), mapsUrl: orNull(cleanUrl(form.mapsUrl)) } : null,
      pricing: orNull(form.pricing),
      contact: {
        whatsapp: orNull(cleanPhone(form.whatsapp)),
        phone: orNull(cleanPhone(form.phone)),
        instagram: orNull(cleanInstagram(form.instagram)),
        email: orNull(form.email),
        website: orNull(cleanUrl(form.website)),
      },
    },
    ...(form.text === form.textBefore ? {} : { text: form.text }),
    photo: photoChange(form.photo),
  });
}
