"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { Product } from "@/src/domain/models";
import { readDatabaseRecord, writeDatabaseRecord } from "@/src/platform/shelfcare-database";
import { disablePushNotifications, enablePushNotifications, pushNotificationsConfigured, RoutineReminderTimes, updatePushSchedule } from "./push-client";
import { SheetCloseButton, useSheetClose } from "@/src/ui/sheet-controls";

const preferencesKey = "shelflife.push.preferences.v1";
type Props = { products: readonly Product[]; morningAvailable: boolean; nightAvailable: boolean; onClose: () => void; onNotice: (message: string) => void };

export function NotificationSettingsSheet({ products, morningAvailable, nightAvailable, onClose, onNotice }: Props) {
  const [times, setTimes] = useState<RoutineReminderTimes>({ morningTime: null, nightTime: null });
  const [savedTimes, setSavedTimes] = useState<RoutineReminderTimes>({ morningTime: null, nightTime: null });
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const requestClose = useSheetClose(onClose, loaded && JSON.stringify(times) !== JSON.stringify(savedTimes));

  useEffect(() => {
    void (async () => {
      try {
        const saved = JSON.parse(await readDatabaseRecord(preferencesKey) ?? "null") as Partial<RoutineReminderTimes> | null;
        if (saved) {
          const next = { morningTime: saved.morningTime ?? null, nightTime: saved.nightTime ?? null };
          setTimes(next); setSavedTimes(next);
        }
        setEnabled(Boolean(JSON.parse(await readDatabaseRecord("shelflife.push.v1") ?? "null")));
      } catch { setError("Saved reminder settings could not be read."); }
      setLoaded(true);
    })();
  }, []);

  const changeTime = (period: "morningTime" | "nightTime", value: string) => setTimes((current) => ({ ...current, [period]: value || null }));
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      await writeDatabaseRecord(preferencesKey, JSON.stringify(times));
      setSavedTimes(times);
      if (enabled) await updatePushSchedule(products, { morningTime: morningAvailable ? times.morningTime : null, nightTime: nightAvailable ? times.nightTime : null });
      onNotice("Reminder settings saved");
      onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Reminder settings could not be saved."); }
    finally { setBusy(false); }
  };

  const togglePush = async () => {
    setBusy(true); setError("");
    try {
      if (enabled) {
        await disablePushNotifications();
        setEnabled(false);
        onNotice("Push reminders turned off");
      } else {
        await enablePushNotifications();
        await writeDatabaseRecord(preferencesKey, JSON.stringify(times));
        await updatePushSchedule(products, { morningTime: morningAvailable ? times.morningTime : null, nightTime: nightAvailable ? times.nightTime : null });
        setEnabled(true);
        onNotice("Push reminders are on for this device");
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Push reminders could not be updated."); }
    finally { setBusy(false); }
  };

  return <div className="modal-layer" role="dialog" aria-modal="true" aria-label="Notification settings"><button className="modal-backdrop" onClick={requestClose} aria-label="Close notification settings" /><section className="bottom-sheet preferences-sheet notification-sheet"><div className="sheet-handle" /><SheetCloseButton onClose={requestClose} label="Close notification settings" /><div className="settings-sheet-icon"><Bell aria-hidden="true" /></div><h2>Push reminders</h2><p>Get expiry and routine alerts even when ShelfCare is closed. You control the browser permission and can turn reminders off here at any time.</p>
    <div className="notification-privacy"><strong>What is shared when you turn this on</strong><p>ShelfCare sends this device&apos;s push subscription, selected expiry dates, your timezone, and routine times to deliver alerts. Product names, ingredients, photos, and notes stay on this device.</p></div>
    <form onSubmit={(event) => void save(event)}><fieldset><legend>Routine reminders</legend>{morningAvailable ? <label className="notification-time-row"><span>Morning routine</span><input type="time" value={times.morningTime ?? ""} onChange={(event) => changeTime("morningTime", event.target.value)} disabled={!loaded || busy} /></label> : <p className="notification-unavailable">Add steps to your morning routine to enable its reminder.</p>}{nightAvailable ? <label className="notification-time-row"><span>Night routine</span><input type="time" value={times.nightTime ?? ""} onChange={(event) => changeTime("nightTime", event.target.value)} disabled={!loaded || busy} /></label> : <p className="notification-unavailable">Add steps to your night routine to enable its reminder.</p>}<small>Leave a time blank to skip that routine. Times follow this device&apos;s timezone.</small></fieldset>
    <p className="notification-expiry-note">Expiry alerts use the reminder choices on each product and arrive at 9 a.m. the day before expiry. Reminders with the same date are grouped into one alert.</p>
    {!pushNotificationsConfigured && <p className="notification-unconfigured" role="status">Push reminders are not configured for this build yet. Calendar reminders are still available.</p>}
    {error && <p className="service-error" role="alert">{error}</p>}
    <button type="submit" className="primary-button" disabled={!loaded || busy}>{busy ? "Saving…" : "Save reminder times"}</button>
    <button type="button" className={enabled ? "notification-disable-button" : "notification-enable-button"} aria-pressed={enabled} onClick={() => void togglePush()} disabled={!loaded || busy}>{enabled ? <><BellOff aria-hidden="true" />Turn off push reminders</> : <><Bell aria-hidden="true" />Allow push reminders on this device</>}</button>
    </form></section></div>;
}
