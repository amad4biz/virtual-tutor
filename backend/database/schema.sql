-- ============================================================================
-- Tutor Balal Elementary Virtual Tutor (Grades K-6)
-- MySQL 8+ Schema & Seed Data (virtual_tutor_db)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS virtual_tutor_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE virtual_tutor_db;

-- ----------------------------------------------------------------------------
-- 1. Parents
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS parents (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(191) NOT NULL,
  name VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL DEFAULT '',
  pin_code VARCHAR(255) NOT NULL DEFAULT '1234',
  role ENUM('parent', 'teacher', 'admin', 'owner') NOT NULL DEFAULT 'parent',
  classroom_name VARCHAR(120) NULL,
  approval_status ENUM('approved', 'pending', 'rejected') NOT NULL DEFAULT 'approved',
  approved_at TIMESTAMP NULL,
  approved_by INT UNSIGNED NULL,
  rejection_reason VARCHAR(255) NULL,
  last_login_at TIMESTAMP NULL,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  coppa_consent_at TIMESTAMP NULL,
  coppa_consent_version VARCHAR(32) NULL,
  coppa_consent_ip VARCHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_parents_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Students (Elementary learners, Grades K-6; K = 0)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS students (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_id INT UNSIGNED NOT NULL,
  name VARCHAR(80) NOT NULL,
  grade_level TINYINT UNSIGNED NOT NULL DEFAULT 3 COMMENT '0=Kindergarten, 1..6=Grades 1-6',
  classroom_group VARCHAR(80) NULL,
  avatar_emoji VARCHAR(16) NOT NULL DEFAULT '🦉',
  avatar_color VARCHAR(20) NOT NULL DEFAULT '#2563EB',
  stars_total INT UNSIGNED NOT NULL DEFAULT 0,
  stars_balance INT UNSIGNED NOT NULL DEFAULT 0,
  equipped_owl_item VARCHAR(64) NOT NULL DEFAULT 'classic_cap',
  equipped_vehicle VARCHAR(64) NULL DEFAULT NULL,
  equipped_toy VARCHAR(64) NULL DEFAULT NULL,
  equipped_pet VARCHAR(64) NULL DEFAULT NULL,
  equipped_theme VARCHAR(64) NOT NULL DEFAULT 'theme_study_loft',
  reading_check_mode ENUM('manual', 'auto_on_stop', 'hands_free') NOT NULL DEFAULT 'auto_on_stop',
  current_streak_days INT UNSIGNED NOT NULL DEFAULT 0,
  last_active_date DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_students_parent_id (parent_id),
  CONSTRAINT fk_students_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Concept Library (Cached explainer videos & Google Flow storyboards)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS concept_library (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  concept_tag VARCHAR(120) NOT NULL,
  title VARCHAR(180) NOT NULL,
  grade_level TINYINT UNSIGNED NOT NULL DEFAULT 3,
  subject VARCHAR(60) NOT NULL DEFAULT 'Math',
  summary TEXT NULL,
  video_status ENUM('ready', 'queued', 'processing', 'failed') NOT NULL DEFAULT 'queued',
  video_url VARCHAR(255) NULL,
  storyboard_json JSON NULL,
  duration_seconds DECIMAL(6,2) NULL,
  last_error TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_concept_library_tag (concept_tag),
  KEY idx_concept_status (video_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Homework Sessions (Twin Problem + Socratic Hints + Completion Stars)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS homework_sessions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  concept_tag VARCHAR(120) NOT NULL,
  detected_problem_summary VARCHAR(500) NOT NULL,
  twin_problem_json JSON NOT NULL,
  socratic_hints_json JSON NOT NULL,
  student_answer VARCHAR(255) NULL,
  hints_used TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  stars_earned TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_hw_student_created (student_id, created_at),
  KEY idx_hw_concept_tag (concept_tag),
  CONSTRAINT fk_hw_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_hw_concept FOREIGN KEY (concept_tag) REFERENCES concept_library(concept_tag) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Reading Sessions (Read-Aloud Audio Evaluations & Book Page OCR)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reading_sessions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  passage_title VARCHAR(180) NOT NULL,
  expected_text TEXT NOT NULL,
  transcript_text TEXT NOT NULL,
  accuracy_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  wpm SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  word_breakdown_json JSON NOT NULL,
  focus_phonics_rule VARCHAR(160) NOT NULL,
  phonics_explanation TEXT NULL,
  practice_words_json JSON NULL,
  encouragement_note TEXT NULL,
  stars_earned TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_reading_student_created (student_id, created_at),
  CONSTRAINT fk_reading_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Student Concept Mastery (Parent Dashboard Math Analytics)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_concept_mastery (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  concept_tag VARCHAR(120) NOT NULL,
  concept_title VARCHAR(180) NOT NULL,
  mastery_score TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0 to 100',
  attempts_count INT UNSIGNED NOT NULL DEFAULT 0,
  completed_count INT UNSIGNED NOT NULL DEFAULT 0,
  last_practiced_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_concept (student_id, concept_tag),
  CONSTRAINT fk_mastery_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Student Phonics Gaps (Parent Dashboard Reading Analytics)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_phonics_gaps (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  phonics_rule VARCHAR(160) NOT NULL,
  explanation TEXT NULL,
  example_words_json JSON NULL,
  occurrence_count INT UNSIGNED NOT NULL DEFAULT 1,
  status ENUM('active', 'improving', 'mastered') NOT NULL DEFAULT 'active',
  last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_phonics (student_id, phonics_rule),
  CONSTRAINT fk_phonics_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Skill Quest Runs (Daily 5-Minute Math Fluency & Audio Spelling Bee)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS skill_quest_runs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  quest_type ENUM('math_fluency', 'spelling_bee') NOT NULL,
  grade_level TINYINT UNSIGNED NOT NULL DEFAULT 3,
  score_correct TINYINT UNSIGNED NOT NULL DEFAULT 0,
  total_questions TINYINT UNSIGNED NOT NULL DEFAULT 5,
  stars_earned TINYINT UNSIGNED NOT NULL DEFAULT 0,
  details_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_quest_student_created (student_id, created_at),
  CONSTRAINT fk_quest_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. Student Achievement Badges (Trophy Shelf)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_badges (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  badge_key VARCHAR(64) NOT NULL,
  title VARCHAR(120) NOT NULL,
  icon_emoji VARCHAR(16) NOT NULL,
  description VARCHAR(255) NOT NULL,
  earned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_badge (student_id, badge_key),
  CONSTRAINT fk_badge_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. Student Unlocked Shop Items (Vehicles, Toys, Pets, Outfits, Avatars, Themes)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_unlocked_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  item_key VARCHAR(64) NOT NULL,
  category VARCHAR(40) NOT NULL,
  unlocked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_item (student_id, item_key),
  CONSTRAINT fk_item_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. Reading Passages Library (Global K-6 Curated + Family AI Stories)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reading_passages (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(120) NOT NULL,
  parent_id INT UNSIGNED NULL COMMENT 'NULL = global curated library; set = private family AI story',
  grade_level TINYINT UNSIGNED NOT NULL DEFAULT 3,
  theme VARCHAR(60) NOT NULL DEFAULT 'Adventure',
  title VARCHAR(180) NOT NULL,
  passage_text TEXT NOT NULL,
  comprehension_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reading_passages_slug (slug),
  KEY idx_reading_passages_grade_parent (grade_level, parent_id),
  CONSTRAINT fk_passage_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. Family Prize Challenges (Parent-Set Goals + Kid-Picked Real-World Prizes)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS family_challenges (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_id INT UNSIGNED NOT NULL,
  student_id INT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  goal_type ENUM('stars_target', 'reading_streak_accuracy', 'math_sessions', 'quests_completed', 'finance_lessons') NOT NULL,
  target_count INT UNSIGNED NOT NULL DEFAULT 3,
  min_accuracy_pct TINYINT UNSIGNED NULL COMMENT 'Optional reading accuracy threshold e.g. 90',
  baseline_stars INT UNSIGNED NOT NULL DEFAULT 0,
  prize_options_json JSON NOT NULL,
  selected_prize_label VARCHAR(160) NULL,
  selected_prize_emoji VARCHAR(16) NULL,
  status ENUM('active', 'ready_to_claim', 'claimed', 'delivered') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  claimed_at TIMESTAMP NULL,
  delivered_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_challenges_student_status (student_id, status),
  CONSTRAINT fk_challenge_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE,
  CONSTRAINT fk_challenge_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 13. Finance Sessions (Personal Finance / Money Smarts K-6 Track)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS finance_sessions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  lesson_slug VARCHAR(120) NOT NULL,
  lesson_title VARCHAR(180) NOT NULL,
  grade_level TINYINT UNSIGNED NOT NULL DEFAULT 3,
  score_correct TINYINT UNSIGNED NOT NULL DEFAULT 0,
  total_questions TINYINT UNSIGNED NOT NULL DEFAULT 3,
  stars_earned TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_finance_student_created (student_id, created_at),
  KEY idx_finance_student_slug (student_id, lesson_slug),
  CONSTRAINT fk_finance_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 14. Student Spelling Mastery (Per-Word Tracking: Mastered vs. Needs Retry)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_spelling_mastery (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id INT UNSIGNED NOT NULL,
  word VARCHAR(40) NOT NULL,
  grade_level TINYINT UNSIGNED NOT NULL DEFAULT 3,
  sentence VARCHAR(300) NULL,
  hint VARCHAR(240) NULL,
  source ENUM('curated', 'phonics_gap', 'ai_generated', 'parent_custom') NOT NULL DEFAULT 'curated',
  status ENUM('learning', 'mastered') NOT NULL DEFAULT 'learning',
  correct_count INT UNSIGNED NOT NULL DEFAULT 0,
  wrong_count INT UNSIGNED NOT NULL DEFAULT 0,
  consecutive_correct INT UNSIGNED NOT NULL DEFAULT 0,
  last_practiced_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_spelling_word (student_id, word),
  KEY idx_spelling_student_status (student_id, status),
  CONSTRAINT fk_spelling_mastery_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 15. Dynamic Spelling Word Bank (Shared AI Cache + Parent Custom Weekly Lists)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS spelling_word_bank (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  scope_key VARCHAR(40) NOT NULL DEFAULT 'global' COMMENT 'global or student_<id>',
  student_id INT UNSIGNED NULL,
  grade_level TINYINT UNSIGNED NOT NULL DEFAULT 3,
  word VARCHAR(40) NOT NULL,
  sentence VARCHAR(300) NOT NULL,
  hint VARCHAR(240) NOT NULL,
  source ENUM('ai_generated', 'parent_custom') NOT NULL DEFAULT 'ai_generated',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_bank_scope_grade_word (scope_key, grade_level, word),
  KEY idx_bank_grade_scope (grade_level, scope_key),
  KEY idx_bank_student (student_id),
  CONSTRAINT fk_bank_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 16. Shared AI Response Cache (0-Token Reuse for Words, Mini-Lessons, OCR)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_response_cache (
  cache_key CHAR(64) NOT NULL,
  feature VARCHAR(40) NOT NULL,
  response_json JSON NOT NULL,
  hit_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_hit_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (cache_key),
  KEY idx_ai_cache_feature (feature, last_hit_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 17. AI Token Usage Telemetry & Per-Family Daily Guardrails
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_id INT UNSIGNED NULL,
  student_id INT UNSIGNED NULL,
  feature VARCHAR(40) NOT NULL,
  model VARCHAR(64) NOT NULL DEFAULT '',
  cache_hit BOOLEAN NOT NULL DEFAULT FALSE,
  prompt_tokens INT UNSIGNED NOT NULL DEFAULT 0,
  output_tokens INT UNSIGNED NOT NULL DEFAULT 0,
  total_tokens INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ai_usage_parent_feature_day (parent_id, feature, created_at),
  KEY idx_ai_usage_feature_created (feature, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 18. Parent Progress Email Update Preferences
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS parent_email_preferences (
  parent_id INT UNSIGNED NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  frequency ENUM('off', 'daily', 'weekly') NOT NULL DEFAULT 'weekly',
  day_of_week TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0=Sun .. 6=Sat',
  send_hour TINYINT UNSIGNED NOT NULL DEFAULT 18 COMMENT '0..23 local hour',
  timezone VARCHAR(64) NOT NULL DEFAULT 'America/New_York',
  recipient_emails VARCHAR(255) NULL,
  send_when_inactive BOOLEAN NOT NULL DEFAULT FALSE,
  last_sent_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (parent_id),
  KEY idx_email_pref_enabled_freq (enabled, frequency),
  CONSTRAINT fk_email_pref_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 19. Parent Email Delivery Logs (History & Manual Send Rate-Limiting)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS email_delivery_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_id INT UNSIGNED NOT NULL,
  recipient_emails VARCHAR(255) NOT NULL,
  period_days SMALLINT UNSIGNED NOT NULL DEFAULT 7,
  trigger_type ENUM('manual', 'scheduled') NOT NULL DEFAULT 'manual',
  provider VARCHAR(32) NOT NULL DEFAULT 'preview',
  status ENUM('sent', 'preview', 'failed') NOT NULL DEFAULT 'preview',
  subject VARCHAR(255) NULL,
  error_message TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_email_logs_parent_created (parent_id, created_at),
  CONSTRAINT fk_email_logs_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 20. Platform App Settings (Owner/Admin Global Controls e.g. Email Kill Switch)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key VARCHAR(64) NOT NULL,
  setting_value VARCHAR(255) NOT NULL DEFAULT '',
  updated_by INT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 21. Single-Use Auth Action Tokens (Password Reset & Email Verification)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS auth_action_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  purpose ENUM('password_reset', 'email_verify') NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_auth_token_hash (token_hash),
  KEY idx_auth_tokens_parent_purpose (parent_id, purpose),
  CONSTRAINT fk_auth_tokens_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 22. Family Subscriptions & Stripe Billing State
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS family_subscriptions (
  parent_id INT UNSIGNED NOT NULL,
  plan_tier ENUM('free_trial', 'family_monthly', 'family_annual', 'lifetime_admin') NOT NULL DEFAULT 'free_trial',
  status ENUM('trialing', 'active', 'past_due', 'canceled', 'expired') NOT NULL DEFAULT 'trialing',
  trial_ends_at TIMESTAMP NULL,
  current_period_end TIMESTAMP NULL,
  stripe_customer_id VARCHAR(120) NULL,
  stripe_subscription_id VARCHAR(120) NULL,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (parent_id),
  KEY idx_sub_stripe_customer (stripe_customer_id),
  KEY idx_sub_stripe_subscription (stripe_subscription_id),
  CONSTRAINT fk_sub_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- SEED DATA: 1 Parent, 1 Grade 3 Student ("Maya"), 2 Cached Concepts
-- ============================================================================

INSERT INTO parents (id, email, name, pin_code, role, email_verified)
VALUES (1, 'jordan.rivera@professorowl.app', 'Jordan Rivera', '1234', 'owner', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO students (
  id, parent_id, name, grade_level, avatar_emoji, avatar_color,
  stars_total, stars_balance, equipped_owl_item, current_streak_days, last_active_date
)
VALUES (
  1, 1, 'Maya', 3, '🦊', '#2563EB',
  45, 45, 'classic_cap', 5, CURDATE()
)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  grade_level = VALUES(grade_level);

-- Cached Concept #1: Grade 3 Multiplication with Arrays
INSERT INTO concept_library (
  concept_tag, title, grade_level, subject, summary,
  video_status, video_url, duration_seconds, storyboard_json
)
VALUES (
  'grade3_multiplication_arrays',
  'Multiplication Using Equal Rows & Arrays',
  3,
  'Math',
  'Visualize multiplication as equal rows and columns using neat arrays of dots or stars.',
  'ready',
  '/videos/grade3_multiplication_arrays.mp4',
  24.00,
  JSON_ARRAY(
    JSON_OBJECT(
      'sceneNumber', 1,
      'clipKey', 'owl_intro_whiteboard',
      'flowPrompt', '@TutorOwl wearing round spectacles waves cheerfully next to a clean classroom whiteboard @WhiteboardStyle showing 3 neat rows of 4 bright yellow stars.',
      'narration', 'Hoo-hoo! Let us discover how arrays make multiplication super easy to see! An array arranges objects into equal rows going across and columns going down.',
      'onScreenText', '3 rows x 4 stars = ?'
    ),
    JSON_OBJECT(
      'sceneNumber', 2,
      'clipKey', 'whiteboard_skip_count',
      'flowPrompt', '@WhiteboardStyle animated marker circles each row of 4 stars one by one while @TutorOwl points with a wooden pointer, writing 4, 8, 12 beside the rows.',
      'narration', 'Watch as we skip-count each row of four: four, eight, twelve! Three equal groups of four always make twelve.',
      'onScreenText', '4 -> 8 -> 12  |  3 x 4 = 12'
    ),
    JSON_OBJECT(
      'sceneNumber', 3,
      'clipKey', 'owl_celebrate_recap',
      'flowPrompt', '@TutorOwl gives a joyful wing high-five in front of @WhiteboardStyle showing a big gold star around 3 x 4 = 12.',
      'narration', 'Awesome job! Anytime you see multiplication, picture equal rows and skip-count to check your answer. Now try your own problem!',
      'onScreenText', 'Rows x Columns = Total!'
    )
  )
)
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  summary = VALUES(summary),
  storyboard_json = VALUES(storyboard_json);

-- Cached Concept #2: Grade 3 Equivalent Fractions on a Number Line
INSERT INTO concept_library (
  concept_tag, title, grade_level, subject, summary,
  video_status, video_url, duration_seconds, storyboard_json
)
VALUES (
  'grade3_equivalent_fractions',
  'Finding Equivalent Fractions with Fraction Bars',
  3,
  'Math',
  'See how different fractions like 1/2 and 2/4 cover the exact same amount of a whole.',
  'ready',
  '/videos/grade3_equivalent_fractions.mp4',
  24.00,
  JSON_ARRAY(
    JSON_OBJECT(
      'sceneNumber', 1,
      'clipKey', 'owl_intro_whiteboard',
      'flowPrompt', '@TutorOwl holds a glowing chalk stick beside @WhiteboardStyle showing two equal-length pizza bars: the top split into 2 halves, the bottom split into 4 quarters.',
      'narration', 'Welcome back, math explorer! Equivalent fractions look different on paper, yet they name the exact same size piece of a whole!',
      'onScreenText', '1/2  =  2/4 ?'
    ),
    JSON_OBJECT(
      'sceneNumber', 2,
      'clipKey', 'whiteboard_fraction_bars',
      'flowPrompt', '@WhiteboardStyle shades 1 of 2 parts on the top bar in teal and 2 of 4 parts on the bottom bar in gold, aligning a vertical dashed line right down the middle while @TutorOwl nods.',
      'narration', 'Look closely at the shaded bars! One half stops at the exact same line as two fourths. When we multiply top and bottom by two, the size stays the same!',
      'onScreenText', '1/2 = (1x2)/(2x2) = 2/4'
    ),
    JSON_OBJECT(
      'sceneNumber', 3,
      'clipKey', 'owl_celebrate_recap',
      'flowPrompt', '@TutorOwl flips a golden star coin beside @WhiteboardStyle displaying 1/2 = 2/4 = 3/6 with smiling fraction bars.',
      'narration', 'You cracked the fraction secret! Line up equal bars or number lines to spot equivalent fractions every time.',
      'onScreenText', 'Same Size = Equivalent Fractions!'
    )
  )
)
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  summary = VALUES(summary),
  storyboard_json = VALUES(storyboard_json);

-- Seed initial mastery & phonics history for Maya so Parent Dashboard is populated
INSERT INTO student_concept_mastery (
  student_id, concept_tag, concept_title, mastery_score, attempts_count, completed_count, last_practiced_at
)
VALUES
  (1, 'grade3_multiplication_arrays', 'Multiplication Using Equal Rows & Arrays', 88, 4, 4, NOW() - INTERVAL 1 DAY),
  (1, 'grade3_equivalent_fractions', 'Finding Equivalent Fractions with Fraction Bars', 72, 3, 2, NOW() - INTERVAL 2 DAY)
ON DUPLICATE KEY UPDATE
  mastery_score = VALUES(mastery_score);

INSERT INTO student_phonics_gaps (
  student_id, phonics_rule, explanation, example_words_json, occurrence_count, status, last_seen_at
)
VALUES
  (
    1,
    'Silent E (Magic E) Long Vowels',
    'When a word ends in a quiet e, the e jumps back to make the first vowel say its own long name (like cap -> cape).',
    JSON_ARRAY('cape', 'shine', 'globe', 'flute'),
    2,
    'improving',
    NOW() - INTERVAL 1 DAY
  ),
  (
    1,
    'Vowel Team "ea" (Long E Sound)',
    'When e and a team up together in many words, they work as a pair to make the long E sound.',
    JSON_ARRAY('leaf', 'dream', 'stream', 'peach'),
    1,
    'active',
    NOW() - INTERVAL 3 DAY
  )
ON DUPLICATE KEY UPDATE
  status = VALUES(status);

INSERT INTO reading_sessions (
  id, student_id, passage_title, expected_text, transcript_text,
  accuracy_pct, wpm, word_breakdown_json, focus_phonics_rule,
  phonics_explanation, practice_words_json, encouragement_note, stars_earned, created_at
)
VALUES (
  1,
  1,
  'The Lantern in the Maple Tree',
  'Maya hung a bright paper lantern on the tall maple branch near the garden gate.',
  'Maya hung a bright paper lantern on the tall map branch near the garden gate.',
  93.33,
  84,
  JSON_ARRAY(
    JSON_OBJECT('expectedWord', 'Maya', 'spokenWord', 'Maya', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'hung', 'spokenWord', 'hung', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'a', 'spokenWord', 'a', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'bright', 'spokenWord', 'bright', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'paper', 'spokenWord', 'paper', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'lantern', 'spokenWord', 'lantern', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'on', 'spokenWord', 'on', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'the', 'spokenWord', 'the', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'tall', 'spokenWord', 'tall', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'maple', 'spokenWord', 'map', 'status', 'mispronounced'),
    JSON_OBJECT('expectedWord', 'branch', 'spokenWord', 'branch', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'near', 'spokenWord', 'near', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'the', 'spokenWord', 'the', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'garden', 'spokenWord', 'garden', 'status', 'correct'),
    JSON_OBJECT('expectedWord', 'gate.', 'spokenWord', 'gate', 'status', 'correct')
  ),
  'Silent E (Magic E) Long Vowels',
  'Watch for the quiet e at the end of syllables like maple and gate—it helps the vowel say its long name!',
  JSON_ARRAY('maple', 'table', 'gate', 'shine'),
  'Wonderful expression, Maya! You read smoothly and nailed tricky words like lantern and branch!',
  5,
  NOW() - INTERVAL 1 DAY
)
ON DUPLICATE KEY UPDATE
  accuracy_pct = VALUES(accuracy_pct);
