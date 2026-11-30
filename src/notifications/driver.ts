/**
 * Which driver the rules talk to: the fake while it is on (?notify=…, the gallery, the tests), the
 * phone's own otherwise (device.ts; on the web, its twin device.web.ts, which has nothing).
 */
import { deviceDriver } from './device';
import { fakeDriver } from './fake';
import { useNotify } from './store';
import type { NotifyDriver } from './types';

export function driver(): NotifyDriver {
  return useNotify.getState().fake ? fakeDriver : deviceDriver;
}
