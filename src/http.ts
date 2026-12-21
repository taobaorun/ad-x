import { Failure, isRecord, type RecordData } from './commands.js';
import { setTimeout as wait } from 'node:timers/promises';

export const invalidResponse = () =>
  new Failure(
    'INVALID_RESPONSE',
    4,
    'Unexpected provider response. Check --raw or try later.',
    '上游响应格式异常。请检查 --raw 或稍后重试。',
  );
export const budget = () =>
  new Failure('BUDGET', 4, 'Request budget reached. Narrow the query.', '已达到请求上限，请缩小查询范围。');

function providerError(http: number, code: number | null, retry: string | null) {
  const status = http >= 400 ? http : code;
  const error = (kind: string, exit: number, en: string, zh: string) =>
    new Failure(kind, exit, en, zh, http, code);
  switch (status) {
    case 404:
      return error(
        'NOT_FOUND',
        3,
        'Lookup failed. Check the ID or try later.',
        '查询未命中，请核对 ID 或稍后重试。',
      );
    case 401:
    case 403:
      return error('RESTRICTED', 3, 'Access restricted by the provider.', '上游限制访问。');
    case 410:
    case 501:
      return error('UNAVAILABLE', 3, 'Resource unavailable.', '资源暂不可用。');
    case 429: {
      const hint = retry ? ` (Retry-After: ${retry.slice(0, 64)})` : '';
      return error('RATE_LIMITED', 4, 'Rate limited. Try later.' + hint, '触发限流，请稍后重试。' + hint);
    }
    case 400:
    case 422:
      return error(
        'INVALID_INPUT',
        2,
        'Provider rejected the query. Check --help.',
        '上游拒绝了查询参数，请查看 --help。',
      );
    default:
      return error(
        'UPSTREAM',
        4,
        `Provider error ${status}. Try later.`,
        `上游错误 ${status}，请稍后重试。`,
      );
  }
}

// Only JSON may be mirrored to raw stdout. Never re-serialize or substitute an HTML error page.
function decode(body: string, http: number, retry: string | null, onRaw: (s: string) => void): RecordData {
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    throw http >= 400 ? providerError(http, null, retry) : invalidResponse();
  }
  onRaw(body);
  if (!isRecord(data)) throw invalidResponse();
  const code = typeof data.code === 'number' ? data.code : null;
  if (http >= 400 || (code !== null && code >= 400)) throw providerError(http, code, retry);
  if (http !== 200 || code !== 200) throw invalidResponse();
  return data;
}

export function client(onRaw: (s: string) => void, request = fetch) {
  const deadline = Date.now() + 60000;
  let remaining = 32 * 1024 * 1024;
  let next = 0;
  return async (url: URL): Promise<RecordData | null> => {
    for (let attempt = 0; ; attempt++) {
      if (next >= deadline) throw budget();
      if (next > Date.now()) await wait(next - Date.now());
      const timeout = Math.min(10000, deadline - Date.now());
      if (timeout <= 0) throw budget();
      const signal = AbortSignal.timeout(timeout);
      next = Date.now() + 100;
      let retry: string | null = null;
      try {
        const response = await request(url, {
          signal,
          redirect: 'manual',
          credentials: 'omit',
          headers: { accept: 'application/json', 'accept-encoding': 'identity' },
        });
        retry = response.headers.get('retry-after');
        if (response.status === 204) return null;
        if (response.status >= 300 && response.status < 400) {
          void response.body?.cancel().catch(() => {});
          throw providerError(response.status, response.status, retry);
        }
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let body = '';
        while (reader) {
          const chunk = await reader.read();
          if (chunk.done) break;
          remaining -= chunk.value.length;
          if (remaining < 0) {
            void reader.cancel().catch(() => {});
            throw budget();
          }
          body += decoder.decode(chunk.value, { stream: true });
        }
        body += decoder.decode();
        if (signal.aborted) throw signal.reason;
        if (!attempt && [502, 503, 504].includes(response.status)) {
          const delay = retry
            ? /^\d+$/.test(retry)
              ? Number(retry) * 1000
              : Date.parse(retry) - Date.now()
            : 500;
          if (Number.isFinite(delay) && Date.now() + delay < deadline) {
            next = Date.now() + Math.max(500, delay);
            continue;
          }
        }
        return decode(body, response.status, retry, onRaw);
      } catch (e) {
        if (e instanceof Failure) throw e;
        if (attempt === 0 && Date.now() + 500 < deadline && !retry) {
          next = Date.now() + 500;
          continue;
        }
        if (signal.aborted)
          throw new Failure('TIMEOUT', 4, 'Request timed out. Try later.', '请求超时，请稍后重试。');
        throw new Failure(
          'NETWORK',
          4,
          'Cannot reach FxTwitter. Check your connection.',
          '无法连接 FxTwitter，请检查网络。',
        );
      }
    }
  };
}
