import { COLLECTIONS } from '../domain/constants.ts';
import { calendarParts } from '../domain/dates.ts';
import type { Collection } from '../domain/types.ts';
import { decodeEnvelope, invalid } from './validate.ts';
import type { Envelope } from './storage/envelope.ts';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export function previewImport(text: string) {
  if (
    text.length > MAX_IMPORT_BYTES ||
    new TextEncoder().encode(text).byteLength > MAX_IMPORT_BYTES
  ) {
    return invalid('$', '文件超过 5 MB');
  }
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    return invalid('$', '文件不是有效的 JSON');
  }
  const result = decodeEnvelope(input);
  if (result.kind !== 'ok') return result;

  const counts = Object.fromEntries(
    COLLECTIONS.map((key) => [key, result.envelope.data[key].length]),
  ) as Record<Collection, number>;
  return {
    ...result,
    preview: {
      counts,
      schemaVersion: result.source.schemaVersion,
      exportedAt: result.source.exportedAt,
      warnings: result.warnings,
    },
  };
}

export function exportData(envelope: Envelope, now: Date, appVersion: string) {
  const { year, month, day, hour, minute } = calendarParts(
    now,
    envelope.data.settings.timezone,
  );
  return {
    filename: `northstar-export-${year}${month}${day}-${hour}${minute}.json`,
    text: JSON.stringify({
      ...envelope,
      exportedAt: now.toISOString(),
      appVersion,
    }),
    mediaType: 'application/json' as const,
  };
}
