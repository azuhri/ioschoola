import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

// Local development uses the same SQL as the deployed Worker. Node-only.
export function openLocalDB(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  sqlite.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  const directory = new URL('../drizzle/', import.meta.url);
  const {entries} = JSON.parse(readFileSync(new URL('meta/_journal.json', directory), 'utf8'));
  sqlite.exec('CREATE TABLE IF NOT EXISTS local_schema_migrations (tag TEXT PRIMARY KEY)');
  for (const { tag } of entries) {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      if (!sqlite.prepare('SELECT 1 FROM local_schema_migrations WHERE tag=?').get(tag)) {
        sqlite.exec(readFileSync(new URL(tag + '.sql', directory), 'utf8'));
        sqlite.prepare('INSERT INTO local_schema_migrations(tag) VALUES (?)').run(tag);
      }
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      sqlite.close();
      throw error;
    }
  }

  function prepare(sql, params = []) {
    const query = sqlite.prepare(sql);
    return {
      bind(...values) {
        return prepare(sql, values);
      },
      first() {
        return query.get(...params) ?? null;
      },
      run() {
        if (query.columns().length) return {success: true, results: query.all(...params), meta: {}};
        const { changes, lastInsertRowid } = query.run(...params);
        return {success: true, results: [], meta: {changes, last_row_id: Number(lastInsertRowid)}};
      },
    };
  }
  return {
    prepare,
    batch(statements) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map((statement) => statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    close() {
      sqlite.close();
    },
  };
}
