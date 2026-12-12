import { transferPrefix } from '../navigation.ts';

const maxEncodedSize = 64 * 1024;
const maxDecodedSize = 2 * 1024 * 1024;

export interface TransferArchive {
  name: string;
  backup: { format: 'semester-backup-v5'; raw: unknown };
}

type Patch = [path: (string | number)[], value: unknown];
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const safeKey = (key: string) => !['__proto__', 'constructor', 'prototype'].includes(key);
const invalid = () => Error('This transfer link is invalid or unsupported. Ask for a new link or a JSON backup.');
const tooLarge = () => Error('This program is too large for a transfer link. Send its JSON backup instead.');

function catalogPatch(before: unknown, after: unknown, path: Patch[0], changes: Patch[]) {
  if (before === after) return;
  if (path.length === 32) {
    changes.push([path, after]);
  } else if (Array.isArray(before) && Array.isArray(after) && before.length === after.length) {
    after.forEach((value, index) => catalogPatch(before[index], value, [...path, index], changes));
  } else if (record(before) && record(after) && Object.keys(before).every(key => Object.hasOwn(after, key)) && Object.keys(after).every(safeKey)) {
    for (const [key, value] of Object.entries(after)) {
      catalogPatch(Object.hasOwn(before, key) ? before[key] : undefined, value, [...path, key], changes);
    }
  } else {
    changes.push([path, after]);
  }
}

function applyPatch(baseline: unknown, changes: unknown[]) {
  let result = structuredClone(baseline);
  for (const change of changes) {
    if (!Array.isArray(change) || change.length !== 2 || !Array.isArray(change[0]) || change[0].length > 32) throw invalid();
    const [path, value] = change;
    if (!path.length) {
      result = value;
      continue;
    }
    let target = result;
    for (const [index, key] of path.entries()) {
      if (!(Array.isArray(target) ? Number.isInteger(key) && key >= 0 && key < target.length
        : record(target) && typeof key === 'string' && safeKey(key))) throw invalid();
      const parent = target as Record<string, unknown>;
      if (index === path.length - 1) parent[key] = value;
      else {
        if (!Object.hasOwn(parent, key)) throw invalid();
        target = parent[key];
      }
    }
  }
  return result;
}

async function fingerprint(catalog: unknown) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(catalog)));
  return base64url(new Uint8Array(digest));
}

function base64url(bytes: Uint8Array) {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 8192) binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function encode(payload: unknown) {
  const blob = new Blob([JSON.stringify(payload)]);
  if (blob.size > maxDecodedSize) return '';
  const stream = blob.stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const encoded = base64url(bytes);
  return encoded.length <= maxEncodedSize ? `${transferPrefix}1.${encoded}` : '';
}

export async function fullTransfer(archive: TransferArchive) {
  const fragment = await encode(archive);
  if (!fragment) throw tooLarge();
  return fragment;
}

export async function compactTransfer(archive: TransferArchive, baseline: unknown) {
  const { raw, ...plan } = archive.backup;
  const changes: Patch[] = [];
  catalogPatch(baseline, raw, [], changes);
  return encode({ name: archive.name, backup: plan, example: await fingerprint(baseline), changes });
}

async function decode(encoded: string) {
  try {
    const binary = atob(encoded.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let size = 0, json = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxDecodedSize) {
        await reader.cancel();
        throw invalid();
      }
      json += decoder.decode(value, { stream: true });
    }
    return JSON.parse(json + decoder.decode()) as unknown;
  } catch {
    throw invalid();
  }
}

export async function readTransfer(fragment: string, getBaseline: () => Promise<unknown>): Promise<TransferArchive> {
  const prefix = `${transferPrefix}1.`;
  const encoded = fragment.slice(prefix.length);
  if (!fragment.startsWith(prefix) || encoded.length > maxEncodedSize || !/^[\w-]+$/.test(encoded)) throw invalid();
  const data = await decode(encoded);
  if (!record(data) || typeof data.name !== 'string' || !data.name.trim() || !record(data.backup) || data.backup.format !== 'semester-backup-v5') throw invalid();
  let raw = data.backup.raw;
  if (typeof data.example === 'string' && Array.isArray(data.changes)) {
    const baseline = await getBaseline().catch(() => undefined);
    if (!baseline || data.example !== await fingerprint(baseline)) {
      throw Error('This code needs the original example curriculum. Ask for the full transfer link or a JSON backup.');
    }
    raw = applyPatch(baseline, data.changes);
  }
  if (!record(raw) || !Array.isArray(raw.modules)) throw invalid();
  return { name: data.name, backup: { ...data.backup, format: 'semester-backup-v5', raw } };
}
