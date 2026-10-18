import type { SqlDatabase } from '../persistence/sqlDatabase';
import {
  ProductPreferencesError,
  parseProductPreferences,
  type ProductPreferencesStore,
  type ProductPreferencesV1,
} from './productPreferences';

const TABLE_SQL = `CREATE TABLE IF NOT EXISTS package_f_ui_preferences (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payload TEXT NOT NULL
)`;

/**
 * Stores the single preferences row in its own table. It never touches the career tables
 * and runs no kernel or lifecycle code.
 */
export class SqliteProductPreferencesStore implements ProductPreferencesStore {
  #ready: Promise<void> | null = null;
  constructor(private readonly db: SqlDatabase) {}

  #init(): Promise<void> {
    this.#ready ??= this.db.exec(TABLE_SQL).catch((error: unknown) => {
      this.#ready = null;
      throw error;
    });
    return this.#ready;
  }

  async load(): Promise<ProductPreferencesV1 | null> {
    await this.#init();
    const rows = await this.db.all<{ payload: string }>(
      'SELECT payload FROM package_f_ui_preferences WHERE id = 1',
    );
    const row = rows[0];
    if (row === undefined) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.payload);
    } catch {
      throw new ProductPreferencesError(
        'Stored preferences are not valid JSON.',
      );
    }
    return parseProductPreferences(parsed);
  }

  async save(preferences: ProductPreferencesV1): Promise<void> {
    const checked = parseProductPreferences(preferences);
    await this.#init();
    await this.db.run(
      'INSERT OR REPLACE INTO package_f_ui_preferences (id, payload) VALUES (1, ?)',
      [JSON.stringify(checked)],
    );
  }
}
