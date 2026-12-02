'use strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://x:x@localhost/x';
process.env.ANTHROPIC_API_KEY = 'test-key';
process.env.JWT_SECRET = 'test-secret-min-32-characters-padding';

jest.mock('axios');
const axios = require('axios');
const { isPrivateIP, validateUrl, fetchPage } = require('../src/services/scraperService');

describe('isPrivateIP', () => {
  test.each([
    '127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1',
    '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1',
    '::1', '::', 'fe80::1', 'fd00::1', 'fc00::1',
    '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:a9fe:a9fe',
    'not-an-ip',
  ])('blocks %s', (ip) => {
    expect(isPrivateIP(ip)).toBe(true);
  });

  test.each(['8.8.8.8', '1.1.1.1', '172.32.0.1', '2606:4700:4700::1111', '::ffff:8.8.8.8'])(
    'allows public address %s', (ip) => {
      expect(isPrivateIP(ip)).toBe(false);
    }
  );
});

describe('validateUrl', () => {
  test.each([
    'http://127.0.0.1/', 'http://[::1]/', 'http://localhost/',
    'http://2130706433/', 'http://169.254.169.254/latest/meta-data/', 'file:///etc/passwd',
  ])('rejects %s', async (url) => {
    await expect(validateUrl(url)).rejects.toMatchObject({ code: expect.any(String) });
  });
});

describe('fetchPage — redirects are validated hop by hop', () => {
  beforeEach(() => axios.get.mockReset());

  test('a redirect to the cloud metadata address is blocked', async () => {
    axios.get.mockResolvedValueOnce({
      status: 302,
      headers: { location: 'http://169.254.169.254/latest/meta-data/' },
      data: '',
    });
    await expect(fetchPage('https://example.com/')).rejects.toMatchObject({ code: 'SSRF_BLOCKED' });
  });

  test('automatic redirect following is disabled and a body cap is set', async () => {
    axios.get.mockResolvedValueOnce({
      status: 200,
      headers: { 'content-type': 'text/html' },
      data: '<html></html>',
    });
    await fetchPage('https://example.com/');
    const opts = axios.get.mock.calls[0][1];
    expect(opts.maxRedirects).toBe(0);
    expect(opts.maxContentLength).toBeLessThanOrEqual(10 * 1024 * 1024);
  });

  test('gives up after too many redirects', async () => {
    axios.get.mockResolvedValue({
      status: 302,
      headers: { location: 'https://example.com/loop' },
      data: '',
    });
    await expect(fetchPage('https://example.com/')).resolves.toBeNull();
  });
});
