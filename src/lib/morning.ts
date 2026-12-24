import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Need } from './insight';

const ID = 'morning';
export const canRemind = true;
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

/** Android only asks for permission once a channel exists, so that comes first. */
export async function allowReminders(): Promise<boolean> {
  // eslint-disable-next-line import/namespace
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('morning', { name: 'Morning summary', importance: Notifications.AndroidImportance.DEFAULT });
  const has = await Notifications.getPermissionsAsync();
  return has.granted || (await Notifications.requestPermissionsAsync()).granted;
}
/** One quiet note at 9 each morning, written from what needs doing right now. */
export async function planMorning(on: boolean, list: Need[]) {
  await Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
  if (!on || !(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: list.length ? { title: list[0].title, body: list.length > 1 ? `And ${list.length - 1} more to look at` : list[0].detail } : { title: 'A clear morning', body: 'Open Solobrook to see how the month is going.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 9, minute: 0, channelId: 'morning' },
  });
}
