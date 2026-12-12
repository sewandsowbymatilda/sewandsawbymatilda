// Picks the data store: Firebase when configured, otherwise the in-browser demo.
import { DEMO_MODE, STUDIO } from './config.js';

const mod = DEMO_MODE
  ? await import('./store-demo.js')
  : await import('./store-firebase.js');

export const api = mod.api;

// Matilda's own studio details (WhatsApp number, email, area, hours) override config.js.
export const SETTING_KEYS = ['whatsapp', 'email', 'area', 'hours', 'rushDays', 'rushFee', 'depositPct', 'collectDays', 'services', 'discounts'];
try {
  const s = await api.getSettings();
  if (s) for (const k of SETTING_KEYS) if (s[k] != null && s[k] !== '') STUDIO[k] = s[k];
} catch { /* offline or not set yet: keep config.js values */ }
export { DEMO_MODE };
