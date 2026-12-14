import express from 'express';
import pool from '../config/mysql.js';
import { resolveOwnedStudent } from '../middleware/auth.js';
import {
  SHOP_CATALOG,
  awardStarsAndCheckBadges,
  ensureRewardsMultiSlotSchema,
  getRewardsSummaryForStudent,
  mapStudentRow,
} from '../services/rewardsEngine.js';

const router = express.Router();

async function applyEquippedItemToStudent(db, studentId, item) {
  switch (item.category) {
    case 'owl_accessory':
      await db.query('UPDATE students SET equipped_owl_item = ? WHERE id = ?', [
        item.itemKey,
        studentId,
      ]);
      break;
    case 'avatar':
      await db.query('UPDATE students SET avatar_emoji = ? WHERE id = ?', [
        item.emoji,
        studentId,
      ]);
      break;
    case 'vehicle':
      await db.query('UPDATE students SET equipped_vehicle = ? WHERE id = ?', [
        item.itemKey,
        studentId,
      ]);
      break;
    case 'toy':
      await db.query('UPDATE students SET equipped_toy = ? WHERE id = ?', [
        item.itemKey,
        studentId,
      ]);
      break;
    case 'pet':
      await db.query('UPDATE students SET equipped_pet = ? WHERE id = ?', [
        item.itemKey,
        studentId,
      ]);
      break;
    case 'theme':
      await db.query('UPDATE students SET equipped_theme = ? WHERE id = ?', [
        item.itemKey,
        studentId,
      ]);
      break;
    default:
      break;
  }
}

/**
 * GET /api/rewards/:studentId
 * Returns the child's Star Shop items, spendable balance, multi-slot Showroom items, and Trophy Shelf badges.
 */
router.get('/:studentId', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.params.studentId, req.parent.id);
    const summary = await getRewardsSummaryForStudent(student.id);
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/rewards/:studentId/unlock
 * Unlocks a Star Shop item (vehicle, toy, pet, owl_accessory, avatar, or theme)
 * using spendable stars_balance (lifetime stars_total never decreases!).
 */
router.post('/:studentId/unlock', async (req, res, next) => {
  await ensureRewardsMultiSlotSchema();
  const conn = await pool.getConnection();
  try {
    const owned = await resolveOwnedStudent(req.params.studentId, req.parent.id);
    const itemKey = String(req.body.itemKey || '').trim();
    const item = SHOP_CATALOG.find((i) => i.itemKey === itemKey);

    if (!item) {
      return res.status(404).json({ error: 'Shop item not found.' });
    }

    await conn.beginTransaction();

    const [[freshStudent]] = await conn.query(
      'SELECT * FROM students WHERE id = ? FOR UPDATE',
      [owned.id]
    );
    const [existingUnlock] = await conn.query(
      'SELECT id FROM student_unlocked_items WHERE student_id = ? AND item_key = ? LIMIT 1',
      [owned.id, item.itemKey]
    );

    if (existingUnlock.length === 0 && item.costStars > 0) {
      if (Number(freshStudent.stars_balance) < item.costStars) {
        await conn.rollback();
        return res.status(400).json({
          error: `You need ${item.costStars} stars to unlock ${item.name} (you have ${freshStudent.stars_balance} spendable stars).`,
        });
      }

      await conn.query(
        'UPDATE students SET stars_balance = stars_balance - ? WHERE id = ?',
        [item.costStars, owned.id]
      );
      await conn.query(
        'INSERT INTO student_unlocked_items (student_id, item_key, category) VALUES (?, ?, ?)',
        [owned.id, item.itemKey, item.category]
      );
    }

    // Automatically equip newly unlocked item into its dedicated Showroom slot for instant joy!
    await applyEquippedItemToStudent(conn, owned.id, item);

    await conn.commit();

    const badgeCheck = await awardStarsAndCheckBadges(owned.id, 0, []);
    const summary = await getRewardsSummaryForStudent(owned.id);
    return res.json({
      unlockedItem: item,
      newlyUnlockedBadges: badgeCheck.newlyUnlockedBadges,
      ...summary,
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    return next(err);
  } finally {
    conn.release();
  }
});

/**
 * POST /api/rewards/:studentId/equip
 * Equips an already-unlocked item into its Showroom slot (or unequips an optional slot when unequipCategory is passed).
 */
router.post('/:studentId/equip', async (req, res, next) => {
  try {
    await ensureRewardsMultiSlotSchema();
    const owned = await resolveOwnedStudent(req.params.studentId, req.parent.id);
    const unequipCategory = String(req.body.unequipCategory || '').trim();

    if (unequipCategory) {
      const clearColumnMap = {
        vehicle: 'equipped_vehicle',
        toy: 'equipped_toy',
        pet: 'equipped_pet',
      };
      const col = clearColumnMap[unequipCategory];
      if (!col) {
        return res.status(400).json({ error: 'Cannot unequip that category.' });
      }
      await pool.query(`UPDATE students SET ${col} = NULL WHERE id = ?`, [owned.id]);
      const [[updated]] = await pool.query('SELECT * FROM students WHERE id = ?', [owned.id]);
      const summary = await getRewardsSummaryForStudent(owned.id);
      return res.json({
        ...summary,
        student: mapStudentRow(updated),
      });
    }

    const itemKey = String(req.body.itemKey || '').trim();
    const item = SHOP_CATALOG.find((i) => i.itemKey === itemKey);

    if (!item) {
      return res.status(404).json({ error: 'Shop item not found.' });
    }

    if (item.costStars > 0) {
      const [unlocked] = await pool.query(
        'SELECT id FROM student_unlocked_items WHERE student_id = ? AND item_key = ? LIMIT 1',
        [owned.id, item.itemKey]
      );
      if (unlocked.length === 0) {
        return res.status(403).json({ error: 'Unlock this item with stars before equipping it!' });
      }
    }

    await applyEquippedItemToStudent(pool, owned.id, item);

    const [[updated]] = await pool.query('SELECT * FROM students WHERE id = ?', [owned.id]);
    const summary = await getRewardsSummaryForStudent(owned.id);

    return res.json({
      ...summary,
      student: mapStudentRow(updated),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
