import pool from '../config/mysql.js';

export const SHOP_CATALOG = [
  {
    itemKey: 'classic_cap',
    category: 'owl_accessory',
    name: 'Professor Cap',
    emoji: '🎓',
    description: 'Professor Owl’s classic scholarly graduation cap.',
    costStars: 0,
  },
  {
    itemKey: 'wizard_hat',
    category: 'owl_accessory',
    name: 'Starlight Wizard Hat',
    emoji: '🧙',
    description: 'A starry midnight-blue wizard hat for magical math power!',
    costStars: 15,
  },
  {
    itemKey: 'star_shades',
    category: 'owl_accessory',
    name: 'Cool Star Shades',
    emoji: '🕶️',
    description: 'Sunny golden star sunglasses for bright thinkers.',
    costStars: 20,
  },
  {
    itemKey: 'astronaut_helmet',
    category: 'owl_accessory',
    name: 'Space Explorer Visor',
    emoji: '👩‍🚀',
    description: 'Blast off into galaxy-sized fractions and stories!',
    costStars: 25,
  },
  {
    itemKey: 'super_cape',
    category: 'owl_accessory',
    name: 'Super Tutor Cape',
    emoji: '🦸',
    description: 'A heroic crimson cape for unstoppable learners!',
    costStars: 30,
  },
  {
    itemKey: 'golden_crown',
    category: 'owl_accessory',
    name: 'Royal Golden Crown',
    emoji: '👑',
    description: 'A sparkling golden crown for true Owl Scholars.',
    costStars: 35,
  },
  {
    itemKey: 'avatar_dragon',
    category: 'avatar',
    name: 'Friendly Dragon Avatar',
    emoji: '🐉',
    description: 'Switch your learner badge to a cheerful green dragon.',
    costStars: 15,
  },
  {
    itemKey: 'avatar_butterfly',
    category: 'avatar',
    name: 'Blue Butterfly Avatar',
    emoji: '🦋',
    description: 'Switch your learner badge to a bright fluttering butterfly.',
    costStars: 15,
  },
  {
    itemKey: 'avatar_dino',
    category: 'avatar',
    name: 'Curious T-Rex Avatar',
    emoji: '🦖',
    description: 'Switch your learner badge to a math-loving dinosaur.',
    costStars: 15,
  },
  {
    itemKey: 'avatar_octopus',
    category: 'avatar',
    name: 'Clever Octopus Avatar',
    emoji: '🐙',
    description: 'Eight arms for counting, reading, and high-fives!',
    costStars: 15,
  },
];

export const BADGE_CATALOG = [
  {
    badgeKey: 'first_spark',
    title: 'First Spark',
    iconEmoji: '✨',
    description: 'Earned your first stars with Professor Owl!',
    goalHint: 'Complete any math problem, reading check, or daily quest.',
  },
  {
    badgeKey: 'math_explorer',
    title: 'Math Explorer',
    iconEmoji: '🧮',
    description: 'Solved your first Twin Problem step-by-step!',
    goalHint: 'Complete 1 Math Helper Twin Problem.',
  },
  {
    badgeKey: 'bookworm',
    title: 'Super Bookworm',
    iconEmoji: '📚',
    description: 'Read aloud and checked your reading fluency!',
    goalHint: 'Complete 1 Read-Aloud session in Reading Coach.',
  },
  {
    badgeKey: 'story_detective',
    title: 'Story Detective',
    iconEmoji: '🕵️',
    description: 'Answered story comprehension questions like a pro!',
    goalHint: 'Complete a Story Quiz in Reading Coach.',
  },
  {
    badgeKey: 'quest_champion',
    title: 'Quest Champion',
    iconEmoji: '⚡',
    description: 'Finished a Daily 5-Minute Skill Quest!',
    goalHint: 'Finish a Math Fluency or Spelling Bee quest.',
  },
  {
    badgeKey: 'spelling_star',
    title: 'Spelling Bee Star',
    iconEmoji: '🐝',
    description: 'Spelled at least 4 out of 5 words right in a Spelling Bee!',
    goalHint: 'Score 4/5 or higher in Audio Spelling Bee.',
  },
  {
    badgeKey: 'streak_3',
    title: '3-Day Streak',
    iconEmoji: '🔥',
    description: 'Practiced 3 days in a row — awesome habit!',
    goalHint: 'Reach a 3-day learning streak.',
  },
  {
    badgeKey: 'streak_5',
    title: '5-Day Streak Hero',
    iconEmoji: '🏆',
    description: 'Practiced 5 days in a row — unstoppable!',
    goalHint: 'Reach a 5-day learning streak.',
  },
  {
    badgeKey: 'penny_saver',
    title: 'Penny Saver',
    iconEmoji: '🐷',
    description: 'Completed your first Money Smarts personal finance lesson!',
    goalHint: 'Finish 1 lesson in the Money track.',
  },
  {
    badgeKey: 'money_whiz',
    title: 'Money Whiz',
    iconEmoji: '💰',
    description: 'Completed 3 Money Smarts lessons like a young financial pro!',
    goalHint: 'Finish 3 lessons in the Money track.',
  },
];

export function mapStudentRow(row) {
  return {
    id: row.id,
    parentId: row.parent_id,
    name: row.name,
    gradeLevel: row.grade_level,
    avatarEmoji: row.avatar_emoji,
    avatarColor: row.avatar_color,
    starsTotal: Number(row.stars_total || 0),
    starsBalance: Number(row.stars_balance ?? row.stars_total ?? 0),
    equippedOwlItem: row.equipped_owl_item || 'classic_cap',
    readingCheckMode: ['manual', 'auto_on_stop', 'hands_free'].includes(row.reading_check_mode)
      ? row.reading_check_mode
      : 'auto_on_stop',
    currentStreakDays: Number(row.current_streak_days || 0),
    lastActiveDate: row.last_active_date,
    createdAt: row.created_at,
  };
}

/**
 * Atomically awards stars (to both lifetime stars_total and spendable stars_balance),
 * updates the child's daily streak, and auto-unlocks any newly earned achievement badges.
 */
export async function awardStarsAndCheckBadges(studentId, starsToAdd = 0, extraBadgeKeys = []) {
  const safeStars = Math.max(0, Math.round(Number(starsToAdd || 0)));

  if (safeStars > 0) {
    await pool.query(
      `UPDATE students
       SET stars_total = stars_total + ?,
           stars_balance = stars_balance + ?,
           current_streak_days = CASE
             WHEN last_active_date = CURDATE() THEN GREATEST(current_streak_days, 1)
             WHEN last_active_date = CURDATE() - INTERVAL 1 DAY THEN current_streak_days + 1
             ELSE 1
           END,
           last_active_date = CURDATE()
       WHERE id = ?`,
      [safeStars, safeStars, studentId]
    );
  }

  const [[studentRow]] = await pool.query('SELECT * FROM students WHERE id = ? LIMIT 1', [studentId]);
  if (!studentRow) {
    return { student: null, newlyUnlockedBadges: [] };
  }

  // Gather counts to evaluate achievement badge triggers
  const [[mathCount]] = await pool.query(
    'SELECT COUNT(*) AS cnt FROM homework_sessions WHERE student_id = ? AND is_completed = TRUE',
    [studentId]
  );
  const [[readCount]] = await pool.query(
    'SELECT COUNT(*) AS cnt FROM reading_sessions WHERE student_id = ?',
    [studentId]
  );
  const [[questCount]] = await pool.query(
    'SELECT COUNT(*) AS cnt FROM skill_quest_runs WHERE student_id = ?',
    [studentId]
  );
  const [[spellingGreat]] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM skill_quest_runs
     WHERE student_id = ? AND quest_type = 'spelling_bee' AND score_correct >= 4`,
    [studentId]
  );
  const [[financeCount]] = await pool.query(
    'SELECT COUNT(*) AS cnt FROM finance_sessions WHERE student_id = ?',
    [studentId]
  );

  const earnedKeys = new Set(extraBadgeKeys || []);
  if (Number(studentRow.stars_total) > 0) earnedKeys.add('first_spark');
  if (Number(mathCount.cnt) >= 1) earnedKeys.add('math_explorer');
  if (Number(readCount.cnt) >= 1) earnedKeys.add('bookworm');
  if (Number(questCount.cnt) >= 1) earnedKeys.add('quest_champion');
  if (Number(spellingGreat.cnt) >= 1) earnedKeys.add('spelling_star');
  if (Number(financeCount.cnt) >= 1) earnedKeys.add('penny_saver');
  if (Number(financeCount.cnt) >= 3) earnedKeys.add('money_whiz');
  if (Number(studentRow.current_streak_days) >= 3) earnedKeys.add('streak_3');
  if (Number(studentRow.current_streak_days) >= 5) earnedKeys.add('streak_5');

  const [existingRows] = await pool.query(
    'SELECT badge_key FROM student_badges WHERE student_id = ?',
    [studentId]
  );
  const existingKeys = new Set(existingRows.map((r) => r.badge_key));

  const newlyUnlockedBadges = [];
  for (const badge of BADGE_CATALOG) {
    if (earnedKeys.has(badge.badgeKey) && !existingKeys.has(badge.badgeKey)) {
      await pool.query(
        `INSERT IGNORE INTO student_badges (student_id, badge_key, title, icon_emoji, description)
         VALUES (?, ?, ?, ?, ?)`,
        [studentId, badge.badgeKey, badge.title, badge.iconEmoji, badge.description]
      );
      newlyUnlockedBadges.push({
        badgeKey: badge.badgeKey,
        title: badge.title,
        iconEmoji: badge.iconEmoji,
        description: badge.description,
      });
    }
  }

  return {
    student: mapStudentRow(studentRow),
    newlyUnlockedBadges,
  };
}

/**
 * Returns full Star Shop catalog + Trophy Shelf badge status for a child.
 */
export async function getRewardsSummaryForStudent(studentId) {
  // Ensure existing qualifying badges are synced on first visit
  await awardStarsAndCheckBadges(studentId, 0, []);

  const [[studentRow]] = await pool.query('SELECT * FROM students WHERE id = ? LIMIT 1', [studentId]);
  const [unlockedRows] = await pool.query(
    'SELECT item_key, unlocked_at FROM student_unlocked_items WHERE student_id = ?',
    [studentId]
  );
  const [badgeRows] = await pool.query(
    'SELECT badge_key, earned_at FROM student_badges WHERE student_id = ?',
    [studentId]
  );

  const unlockedMap = new Map(unlockedRows.map((r) => [r.item_key, r.unlocked_at]));
  const badgeMap = new Map(badgeRows.map((r) => [r.badge_key, r.earned_at]));
  const student = mapStudentRow(studentRow);

  const shopItems = SHOP_CATALOG.map((item) => {
    const unlocked = item.costStars === 0 || unlockedMap.has(item.itemKey);
    const equipped =
      item.category === 'owl_accessory'
        ? student.equippedOwlItem === item.itemKey
        : student.avatarEmoji === item.emoji;

    return {
      ...item,
      unlocked,
      equipped,
      unlockedAt: unlockedMap.get(item.itemKey) || null,
    };
  });

  const badges = BADGE_CATALOG.map((b) => ({
    ...b,
    earned: badgeMap.has(b.badgeKey),
    earnedAt: badgeMap.get(b.badgeKey) || null,
  }));

  return {
    student,
    shopItems,
    badges,
  };
}
