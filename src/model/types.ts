export type StudyStatus = 'selected' | 'ongoing' | 'finished';
export type Theme = 'system' | 'light' | 'dark';
export type Tab = 'overview' | 'canvas' | 'gpa';
export type ScoreKind = 'scores' | 'expectedScores';

export interface GradeBand {
  code: string;
  label: string;
  min: number;
  points: number;
}

export interface Condition {
  text: string;
  any: boolean;
  ids: string[];
}

export interface Course {
  id: string;
  name: string;
  code: string;
  credits: number;
  semesters: number[];
  groupId: string;
  moduleId: string;
  clauses: Condition[];
  core: boolean;
  transferred: boolean;
}

export interface CourseGroup {
  id: string;
  name: string;
  moduleId: string;
  limit: number;
  courses: string[];
  core: boolean;
  exclusive: boolean;
  slotSemesters?: number[][];
  slotCourses?: (string | null)[];
}

export interface Program {
  name: string;
  courses: Course[];
  groups: CourseGroup[];
  modules: { id: string; name: string; limit: number }[];
  semesters: number;
  total: number;
}

export interface CatalogEntry {
  book: { id: string | number; credit: number | string; altName?: string; name?: string; code?: string };
  semesters: (number | string)[];
  transferCredit?: boolean;
  conditionStatus?: boolean | number;
}

export interface Catalog {
  program?: { nameEng?: string; name?: string; year?: number | string };
  modules: {
    id: string | number; nameEng?: string; name?: string; credit: number | string;
    groups: {
      id: string | number; nameEng?: string; name?: string; creditLimit: number | string;
      books: CatalogEntry[]; plannerSlots?: number[][];
    }[];
  }[];
  conditionsEng?: Record<string, string[]>;
  conditions?: Record<string, string[]>;
  plannerSemesters?: number;
  emptySemesters?: number[];
}

export interface Plan {
  selected: string[];
  statuses: Record<string, StudyStatus>;
  occurrenceStatuses: Record<string, Record<number, StudyStatus>>;
  optionalSlots: Record<string, (string | null)[]>;
  scores: Record<string, number>;
  expectedScores: Record<string, number>;
  gradingBands: GradeBand[];
}

export interface SavedProgram extends Plan {
  id: string;
  name: string;
  raw: Catalog;
}

export interface MoveSource {
  courseId?: string;
  groupId?: string;
  slotIndex?: number;
  from: number;
}

export interface MoveRequest extends MoveSource {
  to: number;
}
