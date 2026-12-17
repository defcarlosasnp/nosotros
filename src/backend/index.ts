import { demoBackend } from './demo';
import { supabaseBackend } from './supabase';
import type { Backend } from './types';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY;
const MODE_KEY = 'nosotros-modo';

/** ¿Hay un proyecto Supabase configurado? Sin él solo existe la demo. */
export const cloudConfigured = Boolean(URL_ && ANON);

export type Mode = 'real' | 'demo';
export function getMode(): Mode {
  const m = localStorage.getItem(MODE_KEY);
  if (m === 'demo' || !cloudConfigured) return 'demo';
  return 'real';
}
export function setMode(m: Mode) {
  localStorage.setItem(MODE_KEY, m);
  backend = null;
}

let backend: Backend | null = null;
export function getBackend(): Backend {
  if (!backend) backend = getMode() === 'demo' ? demoBackend() : supabaseBackend(URL_!, ANON!);
  return backend;
}
