import { parseProgram } from '../domain.ts';
import type { Catalog } from '../model/types.ts';

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid university program catalog.');
  return value as Record<string, unknown>;
}

function array(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw Error('The university program catalog is incomplete.');
  return value;
}

function id(value: unknown): string {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+$/.test(String(value))
    || !Number.isSafeInteger(Number(value)) || Number(value) <= 0) throw Error('Invalid identifier in university program catalog.');
  return String(Number(value));
}

function text(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw Error('Invalid name in university program catalog.');
  return value;
}

function number(value: unknown): number {
  if ((typeof value !== 'number' && typeof value !== 'string') || value === ''
    || !Number.isFinite(Number(value)) || Number(value) < 0) throw Error('Invalid credits or semester in university program catalog.');
  return Number(value);
}

function conditions(value: unknown): Record<string, string[]> | undefined {
  if (value === undefined || value === null) return undefined;
  return Object.fromEntries(Object.entries(object(value)).map(([key, lines]) => {
    if (!Array.isArray(lines) || lines.some(line => typeof line !== 'string')) throw Error('Invalid prerequisites in university program catalog.');
    return [id(key), [...lines]];
  }));
}

// Project an allowlist instead of saving the university response or student profile.
export function readUniversityCatalog(data: unknown): Catalog {
  const source = object(data);
  const program = source.program == null ? undefined : object(source.program);
  const catalog: Catalog = {
    ...(program ? { program: {
      name: text(program.name), nameEng: text(program.nameEng),
      ...(typeof program.year === 'string' || typeof program.year === 'number' ? { year: program.year } : {}),
    } } : {}),
    modules: array(source.modules).map(value => {
      const module = object(value);
      return {
        id: id(module.id), name: text(module.name), nameEng: text(module.nameEng), credit: number(module.credit),
        groups: array(module.groups).map(value => {
          const group = object(value);
          return {
            id: id(group.id), name: text(group.name), nameEng: text(group.nameEng), creditLimit: number(group.creditLimit),
            books: array(group.books).map(value => {
              const entry = object(value), book = object(entry.book);
              const semesters = array(entry.semesters).map(number);
              if (semesters.some(semester => !Number.isInteger(semester) || semester < 1 || semester > 40)) {
                throw Error('University course semesters must be integers from 1 to 40.');
              }
              if (entry.conditionStatus != null && typeof entry.conditionStatus !== 'boolean' && typeof entry.conditionStatus !== 'number') {
                throw Error('Invalid prerequisites in university program catalog.');
              }
              return {
                book: { id: id(book.id), credit: number(book.credit), name: text(book.name), altName: text(book.altName), code: text(book.code) },
                semesters,
                ...(entry.conditionStatus != null ? { conditionStatus: entry.conditionStatus as boolean | number } : {}),
              };
            }),
          };
        }),
      };
    }),
    conditions: conditions(source.conditions),
    conditionsEng: conditions(source.conditionsEng),
  };
  parseProgram(catalog);
  return catalog;
}
