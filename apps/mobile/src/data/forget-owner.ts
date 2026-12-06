import type { SQLiteDatabase } from 'expo-sqlite';

type Database = Pick<
  SQLiteDatabase,
  'getAllAsync' | 'runAsync' | 'withExclusiveTransactionAsync'
>;

const safeName = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Removes everything this phone saved for one account, after the account is
 * deleted. Finds every table with an owner column, so new tables are covered
 * without changes here.
 */
export async function forgetOwner(database: Database, ownerId: string) {
  const tables = await database.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
  );
  await database.withExclusiveTransactionAsync(async (transaction) => {
    for (const { name } of tables) {
      if (!safeName.test(name)) continue;
      const columns = await transaction.getAllAsync<{ name: string }>(
        `PRAGMA table_info(${name})`,
      );
      const owner = columns.find(
        (column) => column.name === 'owner_id' || column.name === 'user_id',
      );
      if (owner)
        await transaction.runAsync(
          `DELETE FROM ${name} WHERE ${owner.name} = ?`,
          ownerId,
        );
    }
    // Per-account settings keep the account id in the key.
    if (tables.some(({ name }) => name === 'settings'))
      await transaction.runAsync(
        "DELETE FROM settings WHERE key LIKE '%' || ? || '%'",
        ownerId,
      );
  });
}
