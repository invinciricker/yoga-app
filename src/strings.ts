/**
 * Every word the user reads, grouped by screen. English only.
 * Short, warm, calm. No exclamation marks. Never write user-facing text inside a component.
 */
export const strings = {
  // Used only until the content has been read (it carries the real names: content/site.yaml).
  app: {
    name: 'Yoga with Maria',
    teacher: 'Maria',
  },
  // The five tabs (docs/V2.md, "The map").
  tabs: {
    home: 'Home',
    practice: 'Practice',
    breathe: 'Breathe',
    meditate: 'Meditate',
    journal: 'Journal',
    barLabel: 'Main',
  },
  // A tab whose area is not built yet (preview app only).
  areas: {
    building: 'This room is being built.',
  },
  common: {
    back: 'Back',
    seeAll: 'See all',
    clear: 'Clear',
    draft: 'Draft',
    // One quiet line under the title when the content could not be refreshed.
    offline: 'Showing your saved copy.',
    minutes: (n: number) => `${n} min`,
    // Read aloud for a player's thin line at the bottom, and written when paused (Meditate): no numbers counting down.
    timeLeft: (minutes: number) => (minutes <= 1 ? 'Less than a minute left' : `About ${minutes} minutes left`),
    months: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ],
  },
  // How the words written in the content files are shown (docs/CONTENT.md).
  levels: { gentle: 'Gentle', steady: 'Steady', strong: 'Strong' },
  focus: {
    'whole-body': 'Whole body',
    hips: 'Hips',
    back: 'Back',
    shoulders: 'Shoulders',
    legs: 'Legs',
    core: 'Core',
    balance: 'Balance',
    breath: 'Breath',
    sleep: 'Sleep',
    energy: 'Energy',
  },
  // The top of Home: the billboard for Maria and her class.
  home: {
    yourTeacher: 'Your teacher',
    nextClass: (weekday: string, time: string, name: string) => `Next class · ${weekday} ${time} · ${name}`,
    meet: (teacher: string) => `Meet ${teacher}`,
    today: 'Today',
    todayHint: 'Moves down to today’s practice',
    you: 'You',
  },
  today: {
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    // The greeting and the label above the big card follow the clock. See src/lib/greeting.ts.
    morning: { part: 'morning', hello: 'Good morning.', line: 'Begin gently.', practice: 'This morning’s practice' },
    afternoon: { part: 'afternoon', hello: 'Good afternoon.', line: 'A pause in the day.', practice: 'Today’s practice' },
    evening: { part: 'evening', hello: 'Good evening.', line: 'Let the day settle.', practice: 'Tonight’s practice' },
    you: 'You',
    begin: 'Begin',
    newFrom: (teacher: string) => `New from ${teacher}`,
    noteFrom: (teacher: string) => `A note from ${teacher}`,
    readNote: 'Read the note',
    readTip: 'Read the tip',
    empty: 'The first lessons are on their way. Pull down to look again.',
    // The big card, once its lesson is done today.
    doneToday: 'Done today',
  },
  // The week card on Today and in You: seven candles, Monday to Sunday.
  week: {
    letters: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    // Monday first, for screen readers.
    names: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    thisWeek: 'This week',
    streak: (n: number) => (n === 1 ? '1 day' : `${n} days in a row`),
    first: 'Light your first candle',
    today: 'Light today’s candle',
    // Read aloud: "4 days in a row. This week, lit: Monday, Tuesday."
    spoken: (title: string, lit: string[]) =>
      lit.length > 0 ? `${title}. This week, lit: ${lit.join(', ')}.` : `${title}. Nothing lit this week yet.`,
  },
  practice: {
    title: 'Practice',
    search: 'Search lessons',
    clearSearch: 'Clear the search',
    filterAll: 'All',
    filterShort: 'Under 15 min',
    filterSaved: 'Saved',
    series: 'Series',
    seriesCount: (n: number) => (n === 1 ? 'Series · 1 lesson' : `Series · ${n} lessons`),
    allLessons: 'All lessons',
    lessonCount: (n: number) => (n === 1 ? '1 lesson' : `${n} lessons`),
    noMatch: 'Nothing matches that yet. Try another word, or clear the search.',
    empty: 'Lessons and series will gather here, ready when you are.',
    // The "Saved" filter, and You → Saved, with nothing in them.
    savedEmpty: 'Tap the bookmark on a lesson to keep it here.',
    notes: (teacher: string) => `Notes from ${teacher}`,
  },
  lesson: {
    play: 'Play video',
    begin: 'Begin practice',
    need: 'You’ll need',
    flow: 'The flow',
    stepHint: 'Moves the video to this moment',
    noteFrom: (teacher: string) => `A note from ${teacher}`,
    place: (series: string, n: number, total: number) => `${series} · ${n} of ${total}`,
    videoError: 'The video would not play here. It may open in YouTube.',
    openYouTube: 'Open in YouTube',
    gone: 'This lesson is no longer here.',
    toPractice: 'Back to Practice',
    markDone: 'Mark as done',
    doneAgain: 'Done again',
    // A quiet line above the bar, once the lesson was done.
    doneToday: 'Done today',
    doneYesterday: 'Done yesterday',
    doneOn: (date: string) => `Done on ${date}`,
    // The bookmark, on the cover and on Today's big card.
    save: 'Save lesson',
    unsave: 'Remove from saved',
    // Read aloud after a lesson's name in a list.
    isDone: 'done',
    isSaved: 'saved',
  },
  // The closing screen, after a lesson (the "After practice" mockup).
  done: {
    wellDone: 'Well done.',
    // "Twelve quiet minutes, just for you." The minutes are a word up to twelve, a number above.
    words: ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'],
    minutes: (n: number, word: string | undefined) =>
      n === 1 ? 'One quiet minute, just for you.' : `${word ?? n} quiet minutes, just for you.`,
    howFelt: 'How did that feel?',
    difficulty: {
      gentle: { title: 'Too gentle', line: 'I could have done more' },
      right: { title: 'Just right', line: 'A good match for today' },
      much: { title: 'Too much', line: 'I had to stop or skip parts' },
    },
    feelingTitle: 'And now you feel… (optional)',
    feelings: { calmer: 'Calmer', energised: 'Energised', stronger: 'Stronger', tired: 'Tired' },
    // Until Phase 9, and still on the web preview or without a backend…
    privacy: 'Your answer stays on your phone.',
    // …and once the answers reach Maria (Phase 9): {teacher} is site.teacherFirstName.
    privacyOnline: (teacher: string) => `${teacher} sees the totals, never who answered.`,
    close: 'Done',
    // The one hand-off to another area, once that area is built (src/day/record.ts, nextStep).
    next: { breathe: 'Three minutes of breath?', sit: 'Sit for five?', write: 'Write a line about it?' },
  },
  series: {
    facts: (lessons: number, minutes: number) =>
      `${lessons === 1 ? '1 lesson' : `${lessons} lessons`} · ${minutes} min`,
    gone: 'This series is no longer here.',
    progress: (done: number, total: number) => `${done} of ${total} done`,
    allDone: (total: number) => `All ${total} done.`,
    continue: 'Continue',
  },
  // Maria's tips and notes (once the "Journal" tab; the data keeps the name "journal").
  notes: {
    title: (teacher: string) => `Notes from ${teacher}`,
    filterAll: 'All',
    filterTips: 'Tips',
    filterNotes: 'Notes',
    tip: 'Tip',
    note: 'Note',
    tryThis: 'Try this',
    gone: 'This page is no longer here.',
    toNotes: 'Back to Notes',
    noMatch: 'Nothing of that kind yet.',
    empty: 'Maria’s tips and notes will be kept here, a few lines at a time.',
  },
  // Maria's page, behind the billboard (docs/phases/phase-3.md). Every block hides when its content is missing.
  maria: {
    yourTeacher: 'Your teacher',
    whyYoga: 'Why yoga',
    classesWith: (teacher: string) => `Classes with ${teacher}`,
    today: 'Today',
    tomorrow: 'Tomorrow',
    next: 'Next',
    // "18:30 – 19:45" and "All levels · 75 min".
    timeRange: (start: string, end: string) => `${start} – ${end}`,
    joined: (parts: string[]) => parts.join(' · '),
    openInMaps: 'Open in Maps',
    message: (teacher: string) => `Message ${teacher}`,
    call: 'Call',
    instagram: 'Instagram',
    email: 'Email',
    website: 'Website',
    // When a link has nothing on this phone to open it: one calm line, then the address itself.
    notOpened: 'That did not open here.',
  },
  // The welcome: three screens, the very first time the app opens (docs/phases/phase-3.md).
  welcome: {
    next: 'Next',
    begin: 'Begin',
    skip: 'Skip',
    skipHint: 'Goes straight to Home',
    place: (n: number, total: number) => `Screen ${n} of ${total}`,
    first: {
      overline: 'Welcome',
      sentence: 'A quiet place to practise, a few minutes at a time.',
    },
    // The second screen until Breathe, Meditate and Journal are all built…
    lessons: {
      overline: (teacher: string) => `With ${teacher}`,
      title: 'Short lessons, any time',
      sentence: (teacher: string) => `Videos, tips and notes from ${teacher}, new ones as she makes them. Free.`,
    },
    // …and once they are.
    everyDay: {
      overline: 'Every day',
      title: 'Move, breathe, sit, write',
      sentence: (teacher: string) =>
        `${teacher}’s lessons, a few slow breaths, a quiet sitting, a page of your own. One small practice a day.`,
    },
    yours: {
      overline: 'Yours',
      title: 'Nothing to sign up for',
      // True with the backend on or off (Phase 9): the answers to "How did that feel?" are neither.
      sentence: 'Open the app and begin. Your journal and your progress stay on your phone.',
    },
  },
  // The Journal: the person's own writing (docs/phases/phase-5.md). Never leaves the phone.
  journal: {
    title: 'Journal',
    private: 'Private. It stays on this phone.',
    // The one suggestion, on the Journal tab and on Today.
    todaysPage: 'Today’s page',
    write: 'Write',
    beginOverline: 'Begin',
    begin: 'Begin',
    theJournal: (title: string) => `The ${title} journal`,
    startThe: (title: string) => `Start the ${title} journal`,
    written: 'Today’s page is written.',
    writtenToday: 'Written today',
    readIt: 'Read it',
    // "Gratitude · Page 6 of 28 · 3 min", "Habit · Week 3 · Day 5 · 1 min". The card on Today is given
    // its page in lower case, because the line runs on: "Habit · week 3 · day 5 · 1 min".
    cardLine: (journal: string, page: string, minutes: number) => `${journal} · ${page} · ${minutes} min`,
    todayLine: (journal: string, page: string, minutes: number) => `${journal} · ${page} · ${minutes} min`,
    pageOf: (n: number, total: number) => `Page ${n} of ${total}`,
    poolPage: (title: string, n: number) => `${title} · ${n}`,
    // A section numbered in weeks (Phase 6): "Week 3 · Day 5", or "week 3 · day 5" inside a line that runs on.
    weekDay: (week: number, day: number, runningOn = false) => (runningOn ? `week ${week} · day ${day}` : `Week ${week} · Day ${day}`),
    // The shelf: one row per journal, then the free pages.
    notStarted: 'Not started yet',
    keepGoing: (title: string, n: number) => (n === 0 ? title : `${title} · ${n === 1 ? '1 page' : `${n} pages`}`),
    finished: (total: number) => `All ${total} pages written`,
    freePages: 'Free pages',
    freeCount: (n: number) => (n === 1 ? '1 page' : `${n} pages`),
    freeEmpty: 'A blank page, whenever you like.',
    newPage: 'New page',
    // A journal's own page.
    minutesAPage: (n: number) => `${n} min a page`,
    // Over the cover: "Page 6 of 28", or in the pool "28 pages, and 4 more".
    poolProgress: (total: number, more: number) => (more === 0 ? `${total} pages` : `${total} pages, and ${more} more`),
    writeToday: 'Write today’s page',
    about: 'About this journal',
    yourPages: 'Your pages',
    skipped: 'Skipped',
    noPagesYet: 'Your pages will gather here, one a day.',
    // Phase 6: a long list of pages, and the pages written before the latest "start again".
    showAll: (n: number) => `Show all ${n} pages`,
    earlier: 'Earlier',
    // Starting a journal again ("Start a new habit"): a confirmation in place, never a pop-up.
    againSentence: 'Start again from the first page? Everything you wrote stays here.',
    againConfirm: 'Start again',
    againCancel: 'Not now',
    gone: 'This journal is no longer here.',
    goneLine: 'Your pages are still yours to read.',
    toJournal: 'Back to Journal',
    // About this journal.
    research: 'The research behind it',
    // Writing a page.
    writtenOn: (date: string) => `Written on ${date}`,
    done: 'Done',
    newerApp: 'This page needs a newer version of the app.',
    passPage: 'Go to the next page',
    pageGone: 'This page is no longer in the journal. Your words are kept as you wrote them.',
    nothingOpen: 'Today’s page is written. The next one opens tomorrow.',
    yes: 'Yes',
    no: 'No',
    outOf: (n: number, to: number) => `${n} out of ${to}`,
    // A scale button, read aloud: "7 out of 10".
    // Phase 6. Under a choice filled in from today's lessons.
    fromPractice: (minutes: number) => `From your practice today: ${minutes} min`,
    // The dots of a week: the count of a yes or no row ("5 of 7"), and each row read aloud as one
    // sentence: "Energy: 3 of 5, 4 of 5, no answer." or "Did it: yes, no, no answer. 5 of 7."
    yesCount: (yes: number, of: number) => `${yes} of ${of}`,
    dotYes: 'yes',
    dotNo: 'no',
    dotNone: 'no answer',
    dotOf: (n: number, to: number) => `${n} of ${to}`,
    dotsSentence: (label: string, cells: string[], count?: string) => `${label}: ${cells.join(', ')}.${count ? ` ${count}.` : ''}`,
    blank: (n: number) => `Blank ${n}`,
    line: (n: number) => `Line ${n}`,
    // Free pages.
    giveMePrompt: 'Give me a prompt',
    anotherPrompt: 'Another prompt',
    freeField: 'Your page',
    deletePage: 'Delete this page',
    deleteConfirm: 'Delete this page for good?',
    delete: 'Delete',
    keep: 'Keep',
    // The pool of "Give me a prompt", in order. The ids are permanent: a page keeps the id it chose.
    freePrompts: [
      {
        id: 'clear-head',
        text: 'Clear my head. Write without stopping for three minutes. Spelling does not matter: nobody will read this but you.',
      },
      {
        id: 'tomorrow',
        text: 'Tomorrow’s list. Before sleep, what is on your mind for tomorrow? Put it here so it can wait until morning.',
      },
      {
        id: 'best-future',
        text: 'My best possible future. Imagine that, a few years from now, things have gone as well as they reasonably could. Describe an ordinary day.',
      },
      {
        id: 'kind-letter',
        text: 'A kind letter to myself. Write to yourself about something you find hard, the way a good friend would.',
      },
      {
        id: 'after-practice',
        text: 'After practice. You have just practised. What did you notice, in your body or in your mind?',
      },
    ],
    // You → Export my journal.
    exportTitle: 'Export my journal',
    exportSentence:
      'This hands your journal to the app you choose, such as your email or notes. From there, that app’s own rules apply.',
    export: 'Export',
    exportPart: (n: number, total: number) => `Export part ${n} of ${total}`,
    exportParts: (total: number) => `Your journal is long, so it comes in ${total} parts. Send them one after the other.`,
    exportHanded: (n: number, total: number) => (n === total ? `All ${total} parts handed over.` : `Part ${n} of ${total} handed over.`),
    exportNothing: 'Nothing is written yet. Your pages will be here to export when there are some.',
    exportFailed: 'Sharing does not work here.',
    // The text that leaves the phone when the person exports it.
    partHeader: (n: number, total: number) => `Part ${n} of ${total}`,
  },
  // Breathe: breathing exercises with a pacer (docs/phases/phase-7.md).
  breathe: {
    title: 'Breathe',
    // The one suggestion on the tab, by the time of day (src/lib/greeting.ts).
    forPart: { morning: 'For this morning', afternoon: 'For this afternoon', evening: 'For this evening' },
    beginFor: (minutes: number) => `Begin · ${minutes} min`,
    doneToday: 'Done today',
    // Today's card.
    cardOverline: (minutes: number) => `Breathe · ${minutes} min`,
    // A tab with no exercise yet (preview app only; the public app hides the tab).
    empty: 'Breathing exercises will gather here.',
    // The words of a step. A step's own label ("Top up") replaces its word.
    word: { in: 'In', hold: 'Hold', out: 'Out' },
    via: { nose: 'through the nose', mouth: 'through the mouth' },
    side: { left: 'left side', right: 'right side' },
    seconds: (n: number) => (n === 1 ? '1 second' : `${n} seconds`),
    // The round in short: "In 4 · Out 6".
    short: (word: string, seconds: number) => `${word} ${seconds}`,
    // An exercise's page.
    overline: 'Breathe',
    oneRound: 'One round',
    howTo: 'How to do it',
    length: 'Length',
    lengthChip: (minutes: number) => `${minutes} min`,
    lengthLabel: (minutes: number) => (minutes === 1 ? '1 minute' : `${minutes} minutes`),
    begin: 'Begin',
    sound: 'Sound',
    soundLine: 'The sound of air with each breath, a bell to begin and to end.',
    vibration: 'Vibration',
    vibrationLine: 'A light tick in the hand at each change.',
    why: 'Why this works',
    sources: 'The research behind it',
    // How strong the evidence is, in plain words.
    levels: {
      strong: { title: 'Strong evidence', line: 'Many good studies agree.' },
      promising: { title: 'Promising evidence', line: 'Some good studies. More are needed.' },
      early: { title: 'Early evidence', line: 'Only a little research so far.' },
      traditional: { title: 'A traditional practice', line: 'From a tradition, with little research of its own.' },
    },
    safety: 'Breathe gently and never strain. If you feel dizzy or uneasy, stop and breathe normally.',
    gone: 'This exercise is no longer here.',
    toBreathe: 'Back to Breathe',
    // The player.
    settle: 'Settle in',
    paused: 'Paused',
    goOn: 'Go on',
    stop: 'Stop',
    pause: 'Pause',
    tapToPause: 'Tap anywhere to pause',
    soundOn: 'Sound on',
    soundOff: 'Sound off',
    // The closing screen.
    closing: 'Breathe easy.',
    closingLine: (minutes: number, title: string) => `${minutes === 1 ? '1 minute' : `${minutes} minutes`} of ${title}`,
    close: 'Done',
  },
  // Meditate (docs/phases/phase-8.md): the quiet timer and the guided sittings.
  meditate: {
    title: 'Meditate',
    // The one suggestion on the tab, by the time of day (src/lib/greeting.ts).
    forPart: { morning: 'For this morning', afternoon: 'For this afternoon', evening: 'For this evening' },
    beginFor: (minutes: number) => `Begin · ${minutes} min`,
    doneToday: 'Done today',
    // Today's card.
    cardOverline: (minutes: number) => `Sit · ${minutes} min`,
    // The quiet timer: the app's own, needing no content.
    timer: {
      title: 'A quiet timer',
      summary: 'A bell to begin, a bell to end.',
      shelfLine: '3 to 20 min',
      goodFor: 'In silence, any time',
    },
    // "8 min · Sitting", "12 min · Lying down".
    facts: (minutes: number, posture: 'sit' | 'lie') => `${minutes} min · ${posture === 'lie' ? 'Lying down' : 'Sitting'}`,
    // A page: the timer's or a sitting's.
    overline: 'Meditate',
    howToSit: 'How to sit',
    // The timer's "How to sit", in three paragraphs.
    howToSitText: [
      'Sit on a cushion, a chair or the edge of the bed, so that your back can be tall without effort. Rest your hands. Let your eyes close, or rest them low.',
      'Let the breath come and go by itself, and rest your attention on it. When you notice that your mind has wandered, and it will, many times, come back to the next breath, kindly. Coming back is the practice.',
      'Start short: a few minutes most days is easier to keep than a long sitting now and then.',
    ],
    length: 'Length',
    lengthChip: (minutes: number) => `${minutes} min`,
    begin: 'Begin',
    halfway: 'Halfway bell',
    halfwayLine: 'One bell in the middle, to come back.',
    vibration: 'Vibration',
    vibrationTimer: 'A light tick in the hand with each bell.',
    vibrationSitting: 'A light tick in the hand with each bell and each line.',
    why: 'Why this works',
    sources: 'The research behind it',
    // The timer's "Why this works": the app's own words (the architect's), level promising.
    timerWhy: [
      'Most of what is known comes from courses of mindfulness meditation, often eight weeks long. Across 47 careful trials, they eased anxiety, low mood and pain a little, and no more than other active treatments, such as exercise. In one trial, beginners who practised for 13 minutes a day felt better and paid attention better after eight weeks, though not yet after four: it takes a while.',
      'Sitting is not always pleasant. In a careful study of an eight-week course, about a third of people had a stretch of practice that got in the way of their day for a while, and 6 to 14 in 100 had effects that lasted more than a month, about as often as with other talking treatments. If that happens to you, stop, and talk to someone you trust.',
    ],
    timerSources: [
      'Goyal, Singh, Sibinga and others (2014). Meditation programs for psychological stress and well-being: a systematic review and meta-analysis. JAMA Internal Medicine, 174(3), 357–368.',
      'Basso, McHale, Ende, Oberlin and Suzuki (2019). Brief, daily meditation enhances attention, memory, mood, and emotional regulation in non-experienced meditators. Behavioural Brain Research, 356, 208–220.',
      'Britton, Lindahl, Cooper, Canby and Palitsky (2021). Defining and measuring meditation-related adverse effects in mindfulness-based programs. Clinical Psychological Science, 9(6), 1185–1204.',
    ],
    keepOpen: 'Keep the app open while you sit: the screen stays on, dimmed. Leaving the app pauses the sitting.',
    safety: 'If sitting stirs up something difficult, open your eyes and stop. That is always all right. This is a practice, not a treatment.',
    gone: 'This sitting is no longer here.',
    toMeditate: 'Back to Meditate',
    // The player.
    settle: 'Settle in',
    settleLine: {
      timer: 'Let your eyes close, or rest them low.',
      sit: 'Let your eyes rest low, near the screen. The words come slowly.',
      lie: 'Lie down where you can see the screen. The words come slowly.',
    },
    paused: 'Paused',
    goOn: 'Go on',
    stop: 'Stop',
    pause: 'Pause',
    // The closing screen.
    closing: 'Welcome back.',
    closingTimer: (minutes: number) => `${minutes === 1 ? '1 minute' : `${minutes} minutes`} of sitting`,
    closingSitting: (minutes: number, title: string) => `${minutes === 1 ? '1 minute' : `${minutes} minutes`} of ${title}`,
    close: 'Done',
  },
  // You: the person's own page (settings now; more in later phases).
  me: {
    title: 'You',
    appearance: 'Appearance',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    reduceMotion: 'Reduce motion',
    reduceMotionLine: 'Fewer moving parts. Your phone’s own setting is always followed too.',
    about: 'About',
    privacy: 'Privacy',
    galleryLink: 'Design gallery',
    // The three numbers at the top: "12 days", "184 minutes", "5 longest run".
    days: (n: number) => (n === 1 ? 'day' : 'days'),
    minutes: (n: number) => (n === 1 ? 'minute' : 'minutes'),
    longest: 'longest run',
    nothingYet: 'Your practice will gather here, a candle a day.',
    saved: 'Saved',
    history: 'History',
    deleteData: 'Delete my data',
    // Phase 9: under "Delete my data" while the deletion online is owed.
    deletionOwed: 'Your sent answers will be deleted the next time this phone is online.',
    // Phase 9: Maria's side, at the very bottom of You (and "How lessons felt" first once signed in).
    teacherSignIn: 'Teacher sign in',
    teacherSignOut: 'Sign out of the teacher account',
    howLessonsFelt: 'How lessons felt',
    // Phase 12: first on You once signed in, above "How lessons felt".
    yourPosts: 'Your posts',
    yourPostsLine: 'Lessons, tips, notes and your page',
  },
  // Phase 10: notifications. The daily nudge, news from the teacher, Today's card and You's section.
  notify: {
    // The two channels, as Android names them in the phone's settings.
    nudgeChannel: 'Daily nudge',
    newsChannel: (teacher: string) => `New from ${teacher}`,
    // The daily nudge, title then text, by weekday (Sunday first, as Date.getDay() counts). No guilt,
    // no streak.
    nudges: (teacher: string): readonly { title: string; body: string }[] => [
      { title: 'A quiet minute', body: 'Sit, breathe, or write a line about your week.' },
      { title: 'A small practice?', body: 'A lesson, a breath, a few quiet minutes. Whatever fits today.' },
      { title: 'Three minutes is enough', body: 'One breathing exercise, or one line in your journal.' },
      { title: 'Here when you’re ready', body: 'Today has one small suggestion for each part of the practice.' },
      { title: 'A pause for you', body: 'Move, breathe, sit or write. Just one.' },
      { title: 'Something gentle', body: 'A few minutes on the mat, or a few minutes of quiet.' },
      { title: 'Slow down for a moment', body: `A short lesson from ${teacher} is waiting.` },
    ],
    // Today's card, once, after the first candle.
    cardTitle: 'A quiet nudge?',
    cardText: (time: string) => `Once a day around ${time}, only on days you have not practised yet.`,
    cardNews: (teacher: string) => `And a word when ${teacher} shares something new.`,
    yes: 'Yes, please',
    notNow: 'Not now',
    cardDone: 'Done. You can change it in You.',
    // You → Notifications, after Appearance.
    title: 'Notifications',
    nudge: 'Daily nudge',
    nudgeOff: 'Once a day, at a time you choose.',
    nudgeOn: (time: string) => `Around ${time}, only on days you have not practised yet.`,
    time: 'Time',
    timeHint: 'Opens your phone’s time picker',
    news: (teacher: string) => `New from ${teacher}`,
    newsLine: (teacher: string) => `When ${teacher} shares a new lesson or note. Never more than one a day.`,
    notInBuild: 'Not in this build yet.',
    // When the phone blocks the app's notifications (refused, or switched off in the phone's settings).
    blocked: 'Notifications are off for this app in your phone’s settings.',
    openSettings: 'Open settings',
  },
  // You → Saved.
  saved: {
    title: 'Saved',
  },
  // You → History: what was done, by day.
  history: {
    title: 'History',
    today: 'Today',
    yesterday: 'Yesterday',
    // A breathing session (Phase 7): "3 min · Breathe".
    breathLine: (minutes: number) => `${minutes} min · Breathe`,
    // A sitting (Phase 8): "10 min · Meditate".
    sitLine: (minutes: number) => `${minutes} min · Meditate`,
  },
  // You → Delete my data. A page of its own, not a pop-up.
  deleteData: {
    title: 'Delete my data',
    sentence:
      'This erases your candles, the lessons you finished and saved, your answers, and everything in your journal, from this phone. Your settings stay.',
    // Phase 9, when this phone sends its answers.
    sentenceOnline: (teacher: string) =>
      `This erases your candles, the lessons you finished and saved, your answers, and everything in your journal, from this phone. The answers you sent are deleted from ${teacher}’s totals too. Your settings stay.`,
    delete: 'Delete',
    keep: 'Keep',
  },
  // Maria's side (Phase 9): her sign-in, and the totals of "How did that feel?".
  teacher: {
    signInTitle: 'Teacher sign in',
    signInSentence: (teacher: string) => `For ${teacher}: post your lessons and notes, and see how they felt. Students never need to sign in.`,
    email: 'Email',
    password: 'Password',
    signIn: 'Sign in',
    wrong: 'That email and password don’t match.',
    offline: 'No connection. Try again when you’re online.',
    notTeacher: 'This account is not a teacher account.',
    // "How lessons felt".
    overline: 'Teacher',
    title: 'How lessons felt',
    totalsOnly: 'Totals only. The app never knows who answered.',
    rangeAll: 'All',
    rangeDays: (days: number) => `${days} days`,
    answers: (n: number) => (n === 1 ? '1 answer' : `${n} answers`),
    // Under the bar, so the bar is never the only way to read it. Each part's words are held
    // together (no-break spaces), so a long line breaks only between the parts.
    counts: (gentle: number, right: number, much: number) =>
      [`${gentle} too gentle`, `${right} just right`, `${much} too much`].map((part) => part.replace(/ /g, '\u00a0')).join(' · '),
    // "Calmer 3 · Tired 1".
    feeling: (word: string, n: number) => `${word} ${n}`,
    joined: (parts: string[]) => parts.join(' · '),
    // Read aloud for the bar, which is a picture.
    barLabel: (gentle: number, right: number, much: number) => `${gentle} too gentle, ${right} just right, ${much} too much`,
    unknown: (n: number) => (n === 1 ? '1 answer for a lesson no longer in the app' : `${n} answers for lessons no longer in the app`),
    empty: 'No answers yet. They appear here when people finish a lesson and answer.',
    emptyRange: (days: number) => `No answers in the last ${days} days.`,
    // Offline, under the last totals seen: "Last updated yesterday, 18:40."
    lastUpdated: (day: string, time: string) => `Last updated ${day}, ${time}.`,
    today: 'today',
    yesterday: 'yesterday',
  },
  // Phase 12: Maria posts from her phone (app/teacher/posts, lesson, entry, page).
  posting: {
    overline: 'Teacher',
    title: 'Your posts',
    intro: 'What you post here is live for everyone a few minutes later.',
    newLesson: 'New lesson',
    newEntry: 'New tip or note',
    yourPage: 'Your page',
    yourPageLine: 'Your photo, your classes, how to reach you',
    lessons: 'Lessons',
    entries: 'Tips and notes',
    noLessons: 'No lessons yet.',
    noEntries: 'No tips or notes yet.',
    // The quiet labels on a row.
    onItsWay: 'On its way',
    onItsWayHint: 'Each change appears in the app a few minutes after it is sent.',
    pendingHow: { new: 'New', change: 'Changed', delete: 'Taken away', approve: 'Published' },
    sample: 'Example',
    samplesLine: 'Posts marked Example were written to fill the app. Make them your own, or take them away.',
    draft: 'Draft',
    lessonLine: (level: string, minutes: string) => `${level} · ${minutes}`,
    // The drafts written for her to approve (Alternate nostril, the four sittings).
    drafts: 'Waiting for your yes',
    draftsLine: 'Written for you to make your own. Try each one in the app. When it feels right, publish it.',
    breathKind: 'Breathing',
    sitKind: 'Sitting',
    tryIt: 'Try it',
    publish: 'Publish',
    publishAsk: (title: string) => `Publish “${title}” for everyone?`,
    publishYes: 'Yes, publish it',
    notNow: 'Not now',
    // What happened, in one line at the top of Your posts.
    done: {
      new: 'Posted. It will be live for everyone in a few minutes.',
      change: 'Saved. The change will be live in a few minutes.',
      delete: 'Taken away. It disappears from the app in a few minutes.',
      approve: 'Published. It will be live in a few minutes.',
      page: 'Your page is saved. The change will be live in a few minutes.',
    },
    onItsWayLine: (n: number) => (n === 1 ? 'One change is on its way.' : `${n} changes are on their way.`),
    // The forms.
    newLessonTitle: 'New lesson',
    changeLessonTitle: 'Change the lesson',
    newEntryTitle: 'New tip or note',
    changeEntryTitle: 'Change the tip or note',
    pageTitle: 'Your page',
    photo: 'Photo',
    choosePhoto: 'Choose a photo',
    changePhoto: 'Change the photo',
    removePhoto: 'Remove the photo',
    photoHint: 'Without a photo, the cover is made of soft light.',
    photoBusy: 'Preparing the photo…',
    photoFailed: 'That photo could not be read. Try another one.',
    photoAlt: 'What the photo shows',
    photoAltHint: 'One line, read aloud to people who cannot see it.',
    video: 'YouTube link',
    videoHint: 'On YouTube, tap Share under your video, then Copy link, and paste it here. Leave it empty for a lesson without a video.',
    videoFound: 'Video found.',
    titleField: 'Title',
    summary: 'One sentence about it',
    summaryHint: 'Shown on cards and lists.',
    level: 'Level',
    minutes: 'Minutes',
    focus: 'Focus',
    focusHint: 'One to three.',
    lessonText: 'Before you start',
    lessonTextHint: 'A few lines people read before they begin. An empty line starts a new paragraph.',
    props: 'You’ll need',
    propsHint: 'Separated by commas, like “Mat, blanket”. Leave it empty when nothing is needed.',
    flow: 'The flow',
    flowHint: 'The poses in order. With a time like 3:45, people can jump there in the video.',
    addPose: 'Add a pose',
    poseRow: (n: number) => `Pose ${n}`,
    poseAt: 'Time',
    poseName: 'Pose',
    poseNote: 'Note',
    removePose: (n: number) => `Remove pose ${n}`,
    note: 'A note from you',
    noteHint: 'What you want people to notice in this lesson.',
    notify: 'Tell students',
    notifyLine: 'One notification to those who switched on news from you.',
    kind: 'Kind',
    tip: 'Tip',
    noteKind: 'Note',
    tipLine: 'One small thing to try, in two or three sentences.',
    noteLine: 'Something you have learned, as long as it needs.',
    entryText: 'Text',
    entryTextHint: 'An empty line starts a new paragraph. Lines starting with “- ” become a list.',
    quote: 'A sentence for Home',
    quoteHint: 'Optional. The newest one is shown on Home, in your words.',
    publishLesson: 'Publish the lesson',
    publishEntry: 'Publish',
    save: 'Save the changes',
    savePage: 'Save your page',
    sending: 'Sending…',
    fixFirst: 'Some fields need a look before this can be sent.',
    deleteLesson: 'Take this lesson away',
    deleteEntry: 'Take this away',
    deleteAsk: 'Take it away for everyone? If you change your mind, whoever looks after the app can bring it back.',
    deleteYes: 'Yes, take it away',
    // Your page.
    name: 'Your name',
    tagline: 'Under your name',
    taglineHint: 'Like “Hatha yoga · Nairobi”.',
    portrait: 'Your photo',
    aboutYou: 'About you',
    aboutYouHint: 'How you came to yoga, and what a class with you feels like.',
    benefits: 'Why yoga',
    benefitsHint: 'Up to six short reasons, each with a small picture.',
    addBenefit: 'Add a reason',
    benefitRow: (n: number) => `Reason ${n}`,
    benefitIcon: 'Picture',
    benefitTitle: 'Reason',
    benefitText: 'One sentence',
    removeBenefit: (n: number) => `Remove reason ${n}`,
    icons: { moon: 'Moon', feather: 'Feather', wind: 'Wind', heart: 'Heart', sun: 'Sun', leaf: 'Leaf' },
    classes: 'Your classes',
    addClass: 'Add a class',
    classRow: (n: number) => `Class ${n}`,
    classDay: 'Day',
    classStart: 'Starts',
    classEnd: 'Ends',
    className: 'Class',
    classLevel: 'Level',
    classLevelHint: 'Like “All levels”. Optional.',
    timeHint: 'Like 18:30.',
    removeClass: (n: number) => `Remove class ${n}`,
    days: { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' },
    place: 'Where',
    placeName: 'Name of the place',
    address: 'Address',
    mapsUrl: 'Google Maps link',
    mapsUrlHint: 'In Google Maps: the place, then Share, then Copy link.',
    pricing: 'Price',
    contact: 'How to reach you',
    whatsapp: 'WhatsApp number',
    phone: 'Phone number',
    phoneHint: 'With the country code, like +254712345678.',
    instagram: 'Instagram name',
    email: 'Email',
    website: 'Website',
    // Under a field that needs a look.
    problems: {
      required: 'Write something here.',
      tooLong: (max: number) => `${max} characters at most.`,
      level: 'Choose a level.',
      minutes: 'A number of minutes, from 1 to 180.',
      focus: 'Choose one to three.',
      youtube: 'This is not a link to a YouTube video.',
      time: 'A time like 3:45.',
      clock: 'A time like 18:30.',
      phone: 'A number with its country code, like +254712345678.',
      instagram: 'Only the name, like maria.yoga.',
      email: 'An email address, like name@example.com.',
      url: 'A full address, like https://example.com.',
      alt: 'Describe the photo in one line.',
      props: 'Up to six things, separated by commas, each one short.',
    },
    // When a send did not work.
    failed: {
      offline: 'No connection, or it took too long. Check “Your posts” in a minute: if it is not there, try again.',
      invalid: 'Something in this post could not be read. Check the fields, then try again.',
      photo: 'That photo could not be sent. Try another one.',
      teachersOnly: 'Your teacher sign-in has ended. Sign in again, then send it again.',
      notSetUp: 'Posting is not switched on yet. Whoever looks after the app needs to finish setting it up.',
      tooMany: 'That is a lot of changes for one day. Try again tomorrow.',
      notFound: 'This post is not there any more. Pull down on “Your posts” to see the latest.',
      taken: 'Try again.',
      busy: 'Many changes at once. Wait a moment and try again.',
      github: 'The place where posts are kept did not answer. Try again in a few minutes.',
    },
    signInAgain: 'Sign in again',
    backToPosts: 'Back to your posts',
  },
  // You → About.
  about: {
    sentence: (teacher: string) => `Made for ${teacher}’s students, and for anyone who wants to begin.`,
    careTitle: 'Look after yourself',
    care:
      'Everything here is general guidance, not medical advice. If you are pregnant, injured, unwell, or unsure whether a practice is right for you, ask a doctor first. Stop if something hurts or makes you feel worse.',
    // Which copy of the app this is (src/lib/version.ts).
    version: (version: string) => `Version ${version}`,
    update: (day: string, time: string) => `Update of ${day}, ${time}`,
    embedded: 'The code that came with this build',
    fingerprint: (short: string) => `Fingerprint ${short}`,
    web: 'Web preview',
    welcomeAgain: 'Show the welcome again',
    licences: 'Open-source licences',
  },
  // You → Privacy. The text itself is docs/legal/privacy-policy.md (src/legal/privacy.json).
  privacy: {
    // A placeholder of the policy whose value is not in content/site.yaml yet.
    notSet: '(not set yet)',
  },
  // You → About → Open-source licences.
  licences: {
    title: 'Open-source licences',
    sentence: 'The app is built with these free libraries and typefaces. Thank you to the people who make them.',
    libraries: 'Libraries',
    fonts: 'Typefaces',
  },
  // The design gallery is a checking tool for the owner, shown in the preview app only.
  gallery: {
    title: 'Design gallery',
    type: 'Type',
    typeSample: 'A quiet evening',
    italicSample: 'Let the day settle.',
    colours: 'Colours',
    buttons: 'Buttons',
    primary: 'Begin practice',
    ghost: 'Open in Maps',
    quiet: 'Mark as done',
    disabled: 'Not yet',
    iconButtons: 'Icon buttons',
    save: 'Save lesson',
    chips: 'Chips',
    chipSelected: 'All',
    chipUnselected: 'Gentle',
    chipDisabled: 'Saved',
    chipStatic: 'Mat',
    card: 'Card',
    cardTitle: 'A note from Maria',
    cardBody: 'Cards sit one step above the page, with a hairline around them.',
    sectionHeader: 'Section header',
    settingsRows: 'Settings rows (a ListCard)',
    switchRow: 'Reduce motion',
    switchLine: 'A row with a switch: the whole row is the touch target.',
    linkRow: 'About',
    sectionTitle: 'New from Maria',
    aurasHero: 'Auras, hero size',
    aurasThumb: 'Auras, thumbnail size',
    cover: 'Cover with scrim',
    coverOverline: '12 min · Gentle',
    coverTitle: 'Evening wind-down',
    coverBody: 'A slow floor sequence to release the hips and lower back before bed.',
    lessonParts: 'Lesson card and rows',
    seriesParts: 'Series cards',
    notesParts: 'Note cards',
    areaCards: 'Area cards (Today, later phases)',
    areaSamples: {
      move: { overline: 'Move · 12 min', title: 'Evening wind-down', line: 'Slow, on the floor.' },
      breathe: { overline: 'Breathe · 3 min', title: 'Long exhale', line: 'In for four, out for six.' },
      sit: { overline: 'Sit · 5 min', title: 'A quiet timer', line: 'A bell to begin, a bell to end.' },
      write: { overline: 'Write · 2 min', title: 'Three good things', line: 'Page 6 of 28.' },
    },
    theme: 'Theme',
    areaColours: 'Area colours',
    richText: 'Rich text',
    search: 'Search field',
    states: 'States: offline, draft, loading, empty',
    tabBar: 'Tab bar',
    sample: 'Sample progress',
    sampleSwitch: 'Show sample progress',
    sampleLine:
      'Four days of candles, a series begun, a lesson saved, three minutes of breath yesterday, ten minutes of sitting the day before, pages of the journals and two free pages. In memory only, never saved.',
    // The words of the sample pages, as a person might write them (preview app and web only).
    samplePages: {
      answers: {
        'g-start-satisfaction': 6,
        'g-start-often': 'Now and then',
        'g-d01-good': ['Tea on the balcony before anyone was up', 'A long call with my sister', 'The bus came just as I reached the stop'],
        'g-d01-why': 'My sister called because she remembered my exam. She keeps track of things like that.',
        'g-d02-good': ['The smell of bread at the corner shop', 'A stranger smiled at the dog', 'Finishing my book'],
        'g-d02-why': 'The bread. I only noticed it because I was walking slowly for once.',
        'g-d03-good': ['Leaving work on time', 'Soup for dinner', 'Ten minutes of practice'],
        'g-d03-you': 'I asked for help instead of staying late. It was a small thing to ask.',
        'g-d04-good': ['A quiet train', 'Ana covered my shift', 'Rain on the window at night'],
        'g-d04-who': 'Ana. She swapped her Saturday so I could rest, and did not make a fuss about it.',
        'g-d05-good': ['Hot water', 'A door that locks', 'Light in the evening'],
        'g-d05-why': 'Hot water. A cold morning would be a different day without it.',
        // Habit (Phase 6)
        'h-want': 'Stretch in the morning',
        'h-tiny': 'One slow forward fold after I brush my teeth',
        'h-plan': ['brush my teeth in the morning', 'do one slow forward fold'],
        'h-obstacle': 'Running late for work',
        'h-ifthen': ['I am running late', 'do the fold while the kettle boils'],
        'h-easier': ['Put the mat by the bathroom door', 'Go to bed half an hour earlier', 'A note on the mirror'],
        'h-helped': ['Leaving the mat where I can see it.', 'Doing it before checking my phone.'],
        // Health (Phase 6): a text answer given as a list changes with each page.
        'hl-mood': ['Calm, a bit tired', 'Restless', 'Hopeful', 'Tense, then lighter', 'Flat', 'Easy, content', 'Steady', 'Light'],
        'hl-tomorrow': ['An earlier night', 'A walk at lunch', 'Stretch before bed', 'Water before coffee', 'Stairs, not the lift', 'Outside before noon', 'Phone away at ten', 'A walk at lunch'],
        'hl-notice': ['The days I got outside I slept longer, and the next day had more energy.'],
        'hl-change': ['A ten-minute walk after lunch'],
      } as Record<string, string | number | string[]>,
      // Any other prompt of a sample page.
      text: 'A few quiet words.',
      line: 'Something small',
      free: [
        { prompt: 'tomorrow', text: 'Call the dentist. Buy bread. Ask Ana about Saturday.\nThe rest can wait.' },
        { prompt: undefined, text: 'A slow evening. The flat smelled of oranges and I sat by the window for a while without my phone.' },
      ] as { prompt: string | undefined; text: string }[],
    },
    weekCard: 'Week card',
    choices: 'Answer choices (closing screen)',
    marks: 'Lesson rows: done, saved',
    progress: 'Series progress',
    journalParts: 'Journal: shelf rows and prompts',
    fillSample: 'Today I was glad of ___ because ___.',
    recallLabel: 'On your first page you wrote',
    recallSample: ['Tea on the balcony', 'A long call with my sister'],
    // Phase 7: Breathe.
    breathe: {
      cards: 'Breathe: Today’s card, not done and done, and the shelf',
      round: 'In 4 · Out 6',
      draftTitle: 'Alternate nostril',
      draftRound: 'In 4 · Out 4 · In 4 · Out 4',
      pacer: 'Breathe: the player',
      frames: {
        in: 'The top of a breath in',
        hold: 'A hold',
        out: 'The bottom of a breath out',
        paused: 'Paused',
        reduced: 'Reduce motion: the disc stays still, only the words change',
      },
    },
    // Phase 8: Meditate.
    meditate: {
      cards: 'Meditate: Today’s card, not done and done, and the shelf',
      player: 'Meditate: the player',
      sittingTitle: 'Kindness',
      sittingLine: 'Silently, say to yourself: may I be safe. May I be well. May I be at ease.',
      frames: {
        settle: 'Settling in, before the bell',
        dimmed: 'The quiet timer, the room dimmed',
        line: 'A line of a guided sitting',
        paused: 'Paused, with the time left',
        reduced: 'Reduce motion: the aura does not drift, and the room dims in one short fade',
      },
    },
    // Phase 10: notifications.
    notify: {
      label: 'Notifications: Today’s card and You’s section, in their states',
      tryNudge: 'Nudge me in a minute',
      tryLine: 'Plans one nudge, with today’s words, 60 seconds from now, whatever the candles. Lock the phone and wait: Android may bring it a few minutes late.',
      tried: (time: string) => `Planned for ${time}.`,
      tryFailed: 'Notifications are not allowed for this app yet. Switch on the daily nudge in You first.',
      tryWeb: 'Only on a phone.',
      cardAsk: 'The card, as it first shows',
      cardDone: 'After “Yes, please”',
      cardBlocked: 'After “Yes, please”, refused by the phone',
      sectionOff: 'Both off',
      sectionOn: 'On, with the time',
      sectionBlocked: 'Blocked by the phone',
      sectionNoFirebase: 'A build without Firebase',
    },
    // Phase 9: Maria's side.
    teacher: 'How lessons felt: the cards, from the fake backend’s invented answers, and a field',
    // Phase 6: dots and a choice filled in from today's practice.
    phase6: {
      label: 'Journal: the week as dots, and today’s practice',
      dotsAsk: 'This week',
      dotsHint: 'A bigger dot means more. An empty ring is a day without an answer.',
      dotLabels: ['Did it', 'Energy', 'Sleep'],
      sleepOptions: ['Under 5 hours', '5 to 6', '6 to 7', '7 to 8', '8 to 9', '9 or more'],
      movedAsk: 'How much did you move today?',
      movedHint: 'Walking, stairs, cycling, practice: it all counts.',
      movedOptions: ['Hardly at all', 'A little', '20 minutes or more'],
    },
  },
} as const;
