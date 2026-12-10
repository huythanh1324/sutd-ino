// Alarm-style dose reminders on the phone, so a dose rings even when the app is closed or the box is out of reach.
// Android: an alarm-volume channel that gets through Do Not Disturb, delivered with setAlarmClock (exact time).
// iOS: time-sensitive notifications with the same tone (a silent-mode ring would need Apple's Critical Alerts approval).
import { Alert, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  AndroidAudioContentType, AndroidAudioUsage, AndroidImportance, AndroidNotificationVisibility,
} from 'expo-notifications';
import { Slot, reminderText, reminders } from '../protocol';

const CHANNEL = 'dose-alarm-v1'; // a channel's sound and importance are fixed once created: change the id to change them
const SOUND = 'pill_alarm.wav'; // assets/sounds/pill_alarm.wav, bundled by the expo-notifications plugin in app.json
const DOSE = 'dose-';
const SNOOZE = 'snooze';
export const OPEN_TAKE = '/take' as const;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const content = (title: string, body: string): Notifications.NotificationContentInput => ({
  title, body, sound: SOUND, data: { url: OPEN_TAKE },
  interruptionLevel: 'timeSensitive',
  priority: Notifications.AndroidNotificationPriority.MAX,
});

// Notification permission (and on Android the alarm channel). True when reminders can be shown.
export async function allowReminders() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Dose alarms',
      description: 'Rings when it is time to take your pills',
      importance: AndroidImportance.MAX,
      sound: SOUND,
      audioAttributes: {
        usage: AndroidAudioUsage.ALARM, // alarm volume, not notification volume
        contentType: AndroidAudioContentType.SONIFICATION,
      },
      vibrationPattern: [0, 800, 400, 800, 400, 800],
      bypassDnd: true,
      lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
    });
  }
  const perm = await Notifications.getPermissionsAsync();
  if (perm.granted) return true;
  if (!perm.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

// Android 12+: without exact alarms a dose can ring minutes late. Android 14+ denies it by default, so the user has
// to switch it on in a settings screen. Resolves true when it is allowed (always on iOS and older Android).
export async function allowExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android' || (await Notifications.getExactAlarmPermissionsAsync()).granted) return true;
  return new Promise((done) =>
    Alert.alert('Ring on time', 'Allow PillPal to set alarms, so each dose rings at its exact time.', [
      { text: 'Not now', style: 'cancel', onPress: () => done(false) },
      {
        text: 'Allow',
        onPress: () => Notifications.requestExactAlarmPermissionsAsync().then((r) => done(r.granted), () => done(false)),
      },
    ]),
  );
}

async function cancel(match: (id: string) => boolean) {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(all.filter((n) => match(n.identifier)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

// Replace the repeating dose alarms with the ones for these slots (none when `on` is false)
export async function scheduleReminders(slots: Slot[], on: boolean) {
  await cancel((id) => id.startsWith(DOSE));
  if (!on || !(await Notifications.getPermissionsAsync()).granted) return;
  for (const r of reminders(slots)) {
    const { title, body } = reminderText(slots[r.slot]);
    const time = { hour: r.hour, minute: r.minute, channelId: CHANNEL, delivery: 'alarmClock' as const };
    await Notifications.scheduleNotificationAsync({
      identifier: `${DOSE}${slots[r.slot].id}-${r.weekday ?? 'daily'}`,
      content: content(title, body),
      trigger: r.weekday
        ? { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: r.weekday, ...time }
        : { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...time },
    });
  }
}

// Ring again when the snooze ends, like the box lighting up again
export async function scheduleSnooze(slot: Slot, until: Date) {
  await cancel((id) => id === SNOOZE);
  const { title, body } = reminderText(slot);
  await Notifications.scheduleNotificationAsync({
    identifier: SNOOZE,
    content: content(`${title} (snoozed)`, body),
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: until, channelId: CHANNEL },
  });
}

// Dose taken: stop the snooze alarm and clear the rung ones from the notification list
export async function clearReminders() {
  await cancel((id) => id === SNOOZE);
  await Notifications.dismissAllNotificationsAsync();
}

export const useLastReminderTap = Notifications.useLastNotificationResponse;
