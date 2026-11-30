/**
 * Which driver the rules above talk to: the fake while it is on (preview app and web preview with
 * ?backend=fake, the tests), the real Supabase otherwise.
 */
import { fakeDriver } from './fake';
import { useBackend } from './state';
import { supabaseDriver } from './supabase';
import type { Driver } from './types';

export function driver(): Driver {
  return useBackend.getState().fake ? fakeDriver : supabaseDriver;
}
