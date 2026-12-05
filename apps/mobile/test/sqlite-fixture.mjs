import { DatabaseSync } from 'node:sqlite';

export function createDatabase(t, filename = ':memory:') {
  const sqlite = new DatabaseSync(filename);
  t.after(() => sqlite.close());
  const connection = {
    execAsync: async (sql) => sqlite.exec(sql),
    runAsync: async (sql, ...parameters) =>
      sqlite.prepare(sql).run(...parameters),
    getFirstAsync: async (sql, ...parameters) => {
      const row = sqlite.prepare(sql).get(...parameters);
      return row ? { ...row } : null;
    },
    getAllAsync: async (sql, ...parameters) =>
      sqlite.prepare(sql).all(...parameters),
    withExclusiveTransactionAsync: async (operation) => {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        await operation(connection);
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return connection;
}
