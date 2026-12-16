import { defaultParseSearch, defaultStringifySearch } from '@tanstack/react-router';

function isLongInteger(value: unknown): value is string {
  return (
    typeof value === 'string' && /^-?\d{16,}$/.test(value) && !Number.isSafeInteger(Number(value))
  );
}

export function parseSearch(search: string) {
  const parsed = defaultParseSearch(search) as Record<string, unknown>;
  // Router 在 JSON 解析前就可能将数字串转为 number，必须从原始参数取回完整值。
  const params = new URLSearchParams(search);
  const longKeys = new Set<string>();
  for (const [key, value] of params) {
    if (isLongInteger(value)) longKeys.add(key);
  }
  for (const key of longKeys) {
    const values = params.getAll(key);
    const current = parsed[key];
    if (Array.isArray(current)) {
      values.forEach((raw, index) => {
        if (isLongInteger(raw)) current[index] = raw;
      });
    } else {
      parsed[key] = values[0];
    }
  }
  return parsed;
}

export function stringifySearch(search: Record<string, unknown>) {
  const encoded = defaultStringifySearch(search);
  // 默认序列化会给可解析为数字的字符串加 JSON 引号，外部系统需要原始 ID。
  let params: URLSearchParams | undefined;
  for (const [key, value] of Object.entries(search)) {
    if (!isLongInteger(value)) continue;
    params ??= new URLSearchParams(encoded);
    params.set(key, value);
  }
  return params ? `?${params}` : encoded;
}
