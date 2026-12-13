/**
 * Curated Starter Juz 'Amma & Al-Fatihah Surahs for Daily 1–2 Ayat Kids Hifz Studio.
 * Every verse uses verified Arabic script with full Tashkeel, easy kid transliteration,
 * gentle English meaning, and authentic verse-by-verse Qari recitation audio URLs.
 */

export const HIFZ_RECITERS = [
  {
    id: 'husary_muallim',
    name: 'Sheikh Al-Husary (Muallim — Slow Teacher)',
    shortName: 'Al-Husary (Slow Teacher)',
    folder: 'Husary_Muallim_128kbps',
    description: 'Slow, crystal-clear Tajweed recitation made specifically for children and learners.',
  },
  {
    id: 'alafasy',
    name: 'Sheikh Mishary Rashid Alafasy',
    shortName: 'Mishary Alafasy',
    folder: 'Alafasy_128kbps',
    description: 'Melodic, clear recitation loved by kids and families worldwide.',
  },
];

export function buildAyahAudioUrl(surahNumber, ayahNumber, reciterId = 'husary_muallim') {
  const reciter = HIFZ_RECITERS.find((r) => r.id === reciterId) || HIFZ_RECITERS[0];
  const s = String(surahNumber).padStart(3, '0');
  const a = String(ayahNumber).padStart(3, '0');
  return `https://everyayah.com/data/${reciter.folder}/${s}${a}.mp3`;
}

export const QURAN_HIFZ_SURAHS = [
  {
    surahNumber: 108,
    order: 1,
    slug: 'al-kawthar',
    name: 'Surah Al-Kawthar',
    arabicName: 'سُورَةُ الْكَوْثَر',
    meaning: 'Abundance',
    levelLabel: 'Starter • Shortest Surah!',
    emoji: '🌊',
    ayat: [
      {
        number: 1,
        arabic: 'إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ',
        transliteration: 'Innā a‘ṭaynāka l-kawthar',
        english: 'Indeed, We have granted you abundant goodness (Al-Kawthar).',
      },
      {
        number: 2,
        arabic: 'فَصَلِّ لِرَبِّكَ وَانْحَرْ',
        transliteration: 'Faṣalli lirabbika wanḥar',
        english: 'So pray to your Lord and give in gratitude.',
      },
      {
        number: 3,
        arabic: 'إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ',
        transliteration: 'Inna shāni’aka huwa l-abtar',
        english: 'Indeed, the one who hates you will be cut off from goodness.',
      },
    ],
  },
  {
    surahNumber: 112,
    order: 2,
    slug: 'al-ikhlas',
    name: 'Surah Al-Ikhlas',
    arabicName: 'سُورَةُ الْإِخْلَاص',
    meaning: 'Sincerity (Oneness of Allah)',
    levelLabel: 'Starter • 4 Ayat',
    emoji: '🌟',
    ayat: [
      {
        number: 1,
        arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
        transliteration: 'Qul huwa llāhu aḥad',
        english: 'Say: He is Allah, the One and Only.',
      },
      {
        number: 2,
        arabic: 'اللَّهُ الصَّمَدُ',
        transliteration: 'Allāhu ṣ-ṣamad',
        english: 'Allah, the Eternal, Whom everyone depends on.',
      },
      {
        number: 3,
        arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
        transliteration: 'Lam yalid wa lam yūlad',
        english: 'He has no children, nor was He born.',
      },
      {
        number: 4,
        arabic: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
        transliteration: 'Wa lam yakun lahu kufuwan aḥad',
        english: 'And there is none comparable to Him.',
      },
    ],
  },
  {
    surahNumber: 103,
    order: 3,
    slug: 'al-asr',
    name: 'Surah Al-Asr',
    arabicName: 'سُورَةُ الْعَصْر',
    meaning: 'The Declining Day (Time)',
    levelLabel: 'Starter • 3 Ayat',
    emoji: '⏳',
    ayat: [
      {
        number: 1,
        arabic: 'وَالْعَصْرِ',
        transliteration: 'Wal-‘aṣr',
        english: 'By time,',
      },
      {
        number: 2,
        arabic: 'إِنَّ الْإِنسَانَ لَفِي خُسْرٍ',
        transliteration: 'Inna l-insāna lafī khusr',
        english: 'Indeed, mankind is in loss,',
      },
      {
        number: 3,
        arabic: 'إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ',
        transliteration: 'Illā lladhīna āmanū wa ‘amilū ṣ-ṣāliḥāti wa tawāṣaw bil-ḥaqqi wa tawāṣaw biṣ-ṣabr',
        english: 'Except those who believe, do good deeds, and encourage each other to truth and patience.',
      },
    ],
  },
  {
    surahNumber: 110,
    order: 4,
    slug: 'an-nasr',
    name: 'Surah An-Nasr',
    arabicName: 'سُورَةُ النَّصْر',
    meaning: 'The Help of Allah',
    levelLabel: 'Starter • 3 Ayat',
    emoji: '🕊️',
    ayat: [
      {
        number: 1,
        arabic: 'إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ',
        transliteration: 'Idhā jā’a naṣru llāhi wal-fatḥ',
        english: 'When the help of Allah and victory come,',
      },
      {
        number: 2,
        arabic: 'وَرَأَيْتَ النَّاسَ يَدْخُلُونَ فِي دِينِ اللَّهِ أَفْوَاجًا',
        transliteration: 'Wa ra’ayta n-nāsa yadkhulūna fī dīni llāhi afwājā',
        english: 'And you see people entering the religion of Allah in crowds,',
      },
      {
        number: 3,
        arabic: 'فَسَبِّحْ بِحَمْدِ رَبِّكَ وَاسْتَغْفِرْهُ ۚ إِنَّهُ كَانَ تَوَّابًا',
        transliteration: 'Fasabbiḥ biḥamdi rabbika wastaghfirh, innahu kāna tawwābā',
        english: 'Then praise your Lord and ask His forgiveness. Indeed, He always accepts repentance.',
      },
    ],
  },
  {
    surahNumber: 113,
    order: 5,
    slug: 'al-falaq',
    name: 'Surah Al-Falaq',
    arabicName: 'سُورَةُ الْفَلَق',
    meaning: 'The Daybreak',
    levelLabel: 'Daily Protection • 5 Ayat',
    emoji: '🌅',
    ayat: [
      {
        number: 1,
        arabic: 'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ',
        transliteration: 'Qul a‘ūdhu birabbi l-falaq',
        english: 'Say: I seek protection with the Lord of daybreak,',
      },
      {
        number: 2,
        arabic: 'مِن شَرِّ مَا خَلَقَ',
        transliteration: 'Min sharri mā khalaq',
        english: 'From the harm of whatever He has created,',
      },
      {
        number: 3,
        arabic: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ',
        transliteration: 'Wa min sharri ghāsiqin idhā waqab',
        english: 'And from the harm of darkness when it settles,',
      },
      {
        number: 4,
        arabic: 'وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ',
        transliteration: 'Wa min sharri n-naffāthāti fī l-‘uqad',
        english: 'And from the harm of those who wish bad upon others,',
      },
      {
        number: 5,
        arabic: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
        transliteration: 'Wa min sharri ḥāsidin idhā ḥasad',
        english: 'And from the harm of an envious person when they envy.',
      },
    ],
  },
  {
    surahNumber: 114,
    order: 6,
    slug: 'an-nas',
    name: 'Surah An-Nas',
    arabicName: 'سُورَةُ النَّاس',
    meaning: 'Mankind',
    levelLabel: 'Daily Protection • 6 Ayat',
    emoji: '🛡️',
    ayat: [
      {
        number: 1,
        arabic: 'قُلْ أَعُوذُ بِرَبِّ النَّاسِ',
        transliteration: 'Qul a‘ūdhu birabbi n-nās',
        english: 'Say: I seek protection with the Lord of mankind,',
      },
      {
        number: 2,
        arabic: 'مَلِكِ النَّاسِ',
        transliteration: 'Maliki n-nās',
        english: 'The King of mankind,',
      },
      {
        number: 3,
        arabic: 'إِلَٰهِ النَّاسِ',
        transliteration: 'Ilāhi n-nās',
        english: 'The God of mankind,',
      },
      {
        number: 4,
        arabic: 'مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ',
        transliteration: 'Min sharri l-waswāsi l-khannās',
        english: 'From the harm of the sneaky whisperer,',
      },
      {
        number: 5,
        arabic: 'الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ',
        transliteration: 'Alladhī yuwaswisu fī ṣudūri n-nās',
        english: 'Who whispers into the hearts of people,',
      },
      {
        number: 6,
        arabic: 'مِنَ الْجِنَّةِ وَالنَّاسِ',
        transliteration: 'Mina l-jinnati wan-nās',
        english: 'From among the jinn and mankind.',
      },
    ],
  },
  {
    surahNumber: 1,
    order: 7,
    slug: 'al-fatihah',
    name: 'Surah Al-Fatihah',
    arabicName: 'سُورَةُ الْفَاتِحَة',
    meaning: 'The Opening (Recited in Every Prayer)',
    levelLabel: 'Essential • 7 Ayat',
    emoji: '🕌',
    ayat: [
      {
        number: 1,
        arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
        transliteration: 'Bismillāhi r-raḥmāni r-raḥīm',
        english: 'In the name of Allah, the Most Compassionate, the Most Merciful.',
      },
      {
        number: 2,
        arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
        transliteration: 'Al-ḥamdu lillāhi rabbi l-‘ālamīn',
        english: 'All praise belongs to Allah, Lord of all the worlds.',
      },
      {
        number: 3,
        arabic: 'الرَّحْمَٰنِ الرَّحِيمِ',
        transliteration: 'Ar-raḥmāni r-raḥīm',
        english: 'The Most Compassionate, the Most Merciful.',
      },
      {
        number: 4,
        arabic: 'مَالِكِ يَوْمِ الدِّينِ',
        transliteration: 'Māliki yawmi d-dīn',
        english: 'Master of the Day of Judgment.',
      },
      {
        number: 5,
        arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
        transliteration: 'Iyyāka na‘budu wa iyyāka nasta‘īn',
        english: 'You alone we worship, and You alone we ask for help.',
      },
      {
        number: 6,
        arabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
        transliteration: 'Ihdinā ṣ-ṣirāṭa l-mustaqīm',
        english: 'Guide us along the straight path,',
      },
      {
        number: 7,
        arabic: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
        transliteration: 'Ṣirāṭa lladhīna an‘amta ‘alayhim ghayri l-maghḍūbi ‘alayhim wa lā ḍ-ḍāllīn',
        english: 'The path of those You have blessed—not those who earned anger, nor those who went astray.',
      },
    ],
  },
  {
    surahNumber: 106,
    order: 8,
    slug: 'quraysh',
    name: 'Surah Quraysh',
    arabicName: 'سُورَةُ قُرَيْش',
    meaning: 'The Tribe of Quraysh',
    levelLabel: 'Next Step • 4 Ayat',
    emoji: '🕋',
    ayat: [
      {
        number: 1,
        arabic: 'لِإِيلَافِ قُرَيْشٍ',
        transliteration: 'Li’īlāfi quraysh',
        english: 'For the safety and unity of Quraysh,',
      },
      {
        number: 2,
        arabic: 'إِيلَافِهِمْ رِحْلَةَ الشِّتَاءِ وَالصَّيْفِ',
        transliteration: 'Īlāfihim riḥlata sh-shitā’i waṣ-ṣayf',
        english: 'Their safe journeys in winter and summer,',
      },
      {
        number: 3,
        arabic: 'فَلْيَعْبُدُوا رَبَّ هَٰذَا الْبَيْتِ',
        transliteration: 'Falya‘budū rabba hādhā l-bayt',
        english: 'Let them worship the Lord of this Sacred House (the Ka‘bah),',
      },
      {
        number: 4,
        arabic: 'الَّذِي أَطْعَمَهُم مِّن جُوعٍ وَآمَنَهُم مِّنْ خَوْفٍ',
        transliteration: 'Alladhī aṭ‘amahum min jū‘in wa āmanahum min khawf',
        english: 'Who fed them when they were hungry and kept them safe from fear.',
      },
    ],
  },
  {
    surahNumber: 105,
    order: 9,
    slug: 'al-fil',
    name: 'Surah Al-Fil',
    arabicName: 'سُورَةُ الْفِيل',
    meaning: 'The Elephant',
    levelLabel: 'Story Surah • 5 Ayat',
    emoji: '🐘',
    ayat: [
      {
        number: 1,
        arabic: 'أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَابِ الْفِيلِ',
        transliteration: 'Alam tara kayfa fa‘ala rabbuka bi’aṣḥābi l-fīl',
        english: 'Have you not seen how your Lord dealt with the Army of the Elephant?',
      },
      {
        number: 2,
        arabic: 'أَلَمْ يَجْعَلْ كَيْدَهُمْ فِي تَضْلِيلٍ',
        transliteration: 'Alam yaj‘al kaydahum fī taḍlīl',
        english: 'Did He not make their plan go completely astray?',
      },
      {
        number: 3,
        arabic: 'وَأَرْسَلَ عَلَيْهِمْ طَيْرًا أَبَابِيلَ',
        transliteration: 'Wa arsala ‘alayhim ṭayran abābīl',
        english: 'And He sent against them flocks of birds,',
      },
      {
        number: 4,
        arabic: 'تَرْمِيهِم بِحِجَارَةٍ مِّن سِجِّيلٍ',
        transliteration: 'Tarmīhim biḥijāratin min sijjīl',
        english: 'Dropping upon them stones of baked clay,',
      },
      {
        number: 5,
        arabic: 'فَجَعَلَهُمْ كَعَصْفٍ مَّأْكُولٍ',
        transliteration: 'Faja‘alahum ka‘aṣfin ma’kūl',
        english: 'And left them like eaten-up straw.',
      },
    ],
  },
  {
    surahNumber: 107,
    order: 10,
    slug: 'al-maun',
    name: 'Surah Al-Ma‘un',
    arabicName: 'سُورَةُ الْمَاعُون',
    meaning: 'Small Kindnesses',
    levelLabel: 'Character Surah • 7 Ayat',
    emoji: '🤝',
    ayat: [
      {
        number: 1,
        arabic: 'أَرَأَيْتَ الَّذِي يُكَذِّبُ بِالدِّينِ',
        transliteration: 'Ara’ayta lladhī yukadhdhibu bid-dīn',
        english: 'Have you seen the one who denies the Day of Judgment?',
      },
      {
        number: 2,
        arabic: 'فَذَٰلِكَ الَّذِي يَدُعُّ الْيَتِيمَ',
        transliteration: 'Fadhālika lladhī yadu‘‘u l-yatīm',
        english: 'That is the one who pushes away the orphan,',
      },
      {
        number: 3,
        arabic: 'وَلَا يَحُضُّ عَلَىٰ طَعَامِ الْمِسْكِينِ',
        transliteration: 'Wa lā yaḥuḍḍu ‘alā ṭa‘āmi l-miskīn',
        english: 'And does not encourage feeding the poor.',
      },
      {
        number: 4,
        arabic: 'فَوَيْلٌ لِّلْمُصَلِّينَ',
        transliteration: 'Fawaylun lil-muṣallīn',
        english: 'So woe to those who pray,',
      },
      {
        number: 5,
        arabic: 'الَّذِينَ هُمْ عَن صَلَاتِهِمْ سَاهُونَ',
        transliteration: 'Alladhīna hum ‘an ṣalātihim sāhūn',
        english: 'Who are careless about their prayers,',
      },
      {
        number: 6,
        arabic: 'الَّذِينَ هُمْ يُرَاءُونَ',
        transliteration: 'Alladhīna hum yurā’ūn',
        english: 'Who only do good to show off,',
      },
      {
        number: 7,
        arabic: 'وَيَمْنَعُونَ الْمَاعُونَ',
        transliteration: 'Wa yamna‘ūna l-mā‘ūn',
        english: 'And refuse even small acts of kindness and sharing.',
      },
    ],
  },
];

export const HIFZ_SURAH_MAP = new Map(QURAN_HIFZ_SURAHS.map((s) => [s.surahNumber, s]));

/**
 * Computes the next spaced-review (Muraja'ah) interval in days based on successful review count.
 * Day 1 -> Day 3 -> Day 7 -> Day 14 -> Day 30
 */
export function computeNextReviewIntervalDays(reviewCount = 0) {
  const schedule = [1, 3, 7, 14, 30];
  const idx = Math.max(0, Math.min(schedule.length - 1, Number(reviewCount || 0)));
  return schedule[idx];
}

/**
 * Pure helper: builds today's kid-friendly 1–2 ayat mission (Sabaq + Muraja'ah + Chaining).
 */
export function buildDailyHifzMission({
  activeSurahNumber = 108,
  dailyAyatGoal = 1,
  reciterId = 'husary_muallim',
  progressRows = [],
  nowMs = Date.now(),
}) {
  const safeGoal = Number(dailyAyatGoal) === 2 ? 2 : 1;
  const surah = HIFZ_SURAH_MAP.get(Number(activeSurahNumber)) || QURAN_HIFZ_SURAHS[0];

  const byKey = new Map();
  for (const r of progressRows) {
    byKey.set(`${r.surah_number}:${r.ayah_number}`, r);
  }

  // Enrich active surah ayat with audio & mastery state
  const enrichedAyat = surah.ayat.map((a) => {
    const row = byKey.get(`${surah.surahNumber}:${a.number}`);
    const memorized = Boolean(row?.memorized);
    const nextReviewMs = row?.next_review_at ? new Date(row.next_review_at).getTime() : null;
    const dueForReview = memorized && Boolean(nextReviewMs && nextReviewMs <= nowMs);
    return {
      ...a,
      surahNumber: surah.surahNumber,
      surahName: surah.name,
      audioUrl: buildAyahAudioUrl(surah.surahNumber, a.number, reciterId),
      memorized,
      repetitions: Number(row?.repetitions || 0),
      reviewCount: Number(row?.review_count || 0),
      dueForReview,
      nextReviewAt: row?.next_review_at || null,
    };
  });

  // Today's new ayat (Sabaq): next 1 or 2 unmemorized ayat in the active surah
  const unmemorized = enrichedAyat.filter((a) => !a.memorized);
  const todaysNewAyat = unmemorized.slice(0, safeGoal);

  // Chaining preview: all already-memorized ayat in this surah + today's first new ayat
  const chainUpToNumber =
    todaysNewAyat.length > 0
      ? todaysNewAyat[todaysNewAyat.length - 1].number
      : enrichedAyat.length;
  const chainAyat = enrichedAyat.filter((a) => a.number <= chainUpToNumber);

  // Due spaced reviews (Muraja'ah) across ALL surahs (up to 4 quick cards)
  const dueReviews = [];
  for (const s of QURAN_HIFZ_SURAHS) {
    for (const a of s.ayat) {
      const row = byKey.get(`${s.surahNumber}:${a.number}`);
      if (!row?.memorized || !row?.next_review_at) continue;
      if (new Date(row.next_review_at).getTime() <= nowMs) {
        dueReviews.push({
          ...a,
          surahNumber: s.surahNumber,
          surahName: s.name,
          arabicSurahName: s.arabicName,
          audioUrl: buildAyahAudioUrl(s.surahNumber, a.number, reciterId),
          reviewCount: Number(row.review_count || 0),
        });
      }
    }
  }

  // Count ayat memorized today (UTC date match)
  const todayStr = new Date(nowMs).toISOString().slice(0, 10);
  const memorizedTodayCount = progressRows.filter(
    (r) =>
      r.memorized &&
      r.memorized_at &&
      new Date(r.memorized_at).toISOString().slice(0, 10) === todayStr
  ).length;

  return {
    activeSurah: {
      ...surah,
      ayat: enrichedAyat,
      memorizedCount: enrichedAyat.filter((a) => a.memorized).length,
      totalAyat: enrichedAyat.length,
      completed: unmemorized.length === 0,
    },
    dailyAyatGoal: safeGoal,
    memorizedTodayCount,
    dailyGoalReached: memorizedTodayCount >= safeGoal || unmemorized.length === 0,
    todaysNewAyat,
    chainAyat,
    dueReviews: dueReviews.slice(0, 4),
  };
}
