import type { Need } from './insight';
/** Browsers can't show a note while the site is closed, so the switch is only in the phone app. */
export const canRemind = false;
export const allowReminders = async () => false;
export const planMorning = async (_on: boolean, _list: Need[]) => {};
