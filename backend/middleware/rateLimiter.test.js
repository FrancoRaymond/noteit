import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
}));

vi.mock('../config/upstash.js', () => ({
  ratelimit: {
    limit: mocks.limit,
  },
}));

import rateLimiter from './rateLimiter.js';

function createMockRes() {
  const res = {
    statusCode: null,
    body: null,
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockImplementation((code) => {
    res.statusCode = code;
    return res;
  });
  res.json.mockImplementation((payload) => {
    res.body = payload;
    return res;
  });
  return res;
}

describe('rateLimiter middleware', () => {
  const req = {};
  let res;
  let next;

  beforeEach(() => {
    vi.clearAllMocks();
    res = createMockRes();
    next = vi.fn();
  });

  it('calls next() when rate limit allows the request', async () => {
    mocks.limit.mockResolvedValueOnce({ success: true });

    await rateLimiter(req, res, next);

    expect(mocks.limit).toHaveBeenCalledWith('my-limit-key');
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('returns 429 JSON when rate limit is exceeded', async () => {
    mocks.limit.mockResolvedValueOnce({ success: false });

    await rateLimiter(req, res, next);

    expect(mocks.limit).toHaveBeenCalledWith('my-limit-key');
    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Too many requests, please try again later',
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('logs and calls next(error) when ratelimit.limit throws', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const networkError = new Error('Upstash unavailable');
    mocks.limit.mockRejectedValueOnce(networkError);

    await rateLimiter(req, res, next);

    expect(logSpy).toHaveBeenCalledWith('Rate limit error ', networkError);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(networkError);
    expect(res.status).not.toHaveBeenCalled();

    logSpy.mockRestore();
  });
});