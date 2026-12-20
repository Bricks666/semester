import type { Catalog } from '../model/types.ts';

export interface University {
  id: string;
  name: string;
  portal: string;
}

export interface UniversityCredentials {
  username: string;
  password: string;
  smsCode?: string;
  requestCode?: boolean;
}

export interface AccountProgram {
  id: string;
  name: string;
  current: boolean;
}

export interface UniversitySession {
  readonly programs: readonly AccountProgram[];
  loadProgram(id: string, signal: AbortSignal): Promise<Catalog>;
  dispose(): void;
}

export type ConnectionResult =
  | { kind: 'verification' }
  | { kind: 'connected'; session: UniversitySession };

export interface UniversityProvider {
  id: string;
  name: string;
  universities: readonly University[];
  connect(universityId: string, credentials: UniversityCredentials, signal: AbortSignal): Promise<ConnectionResult>;
}
