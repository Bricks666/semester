import { createIniProvider } from './ini.ts';
import type { UniversityProvider } from './types.ts';

// Add a university only after verifying its endpoint, login flow, and catalog format.
export const universityProviders: readonly UniversityProvider[] = [createIniProvider()];
