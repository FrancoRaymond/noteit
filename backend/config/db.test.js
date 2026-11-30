import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => {
  const query = vi.fn();
  const on = vi.fn();
  const Pool = vi.fn(function MockPool(config) {
    this.config = config;
    this.query = query;
    this.on = on;
  });
  return { query, on, Pool };
});

vi.mock('pg', () => ({
  Pool: mocks.Pool,
}));

vi.mock('dotenv/config', () => ({}));

describe('db.js', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env = { ...originalEnv, DATABASE_URL: 'postgres://test:test@localhost:5432/app' };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it('configures Pool without SSL outside production', async () => {
    process.env.NODE_ENV = 'development';
    const { default: pool } = await import('./db.js');

    expect(mocks.Pool).toHaveBeenCalledWith({
      connectionString: 'postgres://test:test@localhost:5432/app',
    });
    expect(pool.config.ssl).toBeUndefined();
  });

  it('enables SSL with rejectUnauthorized: false in production', async () => {
    process.env.NODE_ENV = 'production';
    await import('./db.js');

    expect(mocks.Pool).toHaveBeenCalledWith({
      connectionString: 'postgres://test:test@localhost:5432/app',
      ssl: { rejectUnauthorized: false },
    });
  });

  it('delegates query(text, params) to pool.query', async () => {
    const fakeResult = { rows: [{ id: 1 }], rowCount: 1 };
    mocks.query.mockResolvedValueOnce(fakeResult);

    const { query } = await import('./db.js');
    const sql = 'SELECT * FROM users WHERE id = $1';
    const params = [1];

    const result = await query(sql, params);

    expect(mocks.query).toHaveBeenCalledWith(sql, params);
    expect(result).toBe(fakeResult);
  });

  it('logs and exits with -1 when pool emits an error', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {}) );

    await import('./db.js');

    const errorHandler = mocks.on.mock.calls.find(([event]) => event === 'error')?.[1];
    expect(errorHandler).toBeTypeOf('function');

    const boom = new Error('connection terminated');
    errorHandler(boom);

    expect(errorSpy).toHaveBeenCalledWith('Unexpected idle PostgreSQL client error:', boom);
    expect(exitSpy).toHaveBeenCalledWith(-1);
  });
});