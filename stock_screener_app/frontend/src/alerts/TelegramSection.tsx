import { useState } from 'react';
import { Send } from 'lucide-react';
import type { Lang } from '../data/types';
import { getDeviceToken, sendTest, startLink, unlink, useTelegramStatus } from './telegram';
import { dismissBackup, getBackup, restoreBackup, useAccountInfo } from '../account/sync';

/** Link this browser to a Telegram chat, so alerts arrive even when the site is closed. */
export default function TelegramSection({ lang, hasRules }: { lang: Lang; hasRules: boolean }) {
  const he = lang === 'he';
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const waiting = !!url;
  const { status, loaded, refresh } = useTelegramStatus(waiting);
  const linked = !!status?.linked && !!getDeviceToken();
  const account = useAccountInfo();
  if (waiting && linked) setUrl(null);

  const connect = async () => {
    setBusy(true);
    setMsg(null);
    const u = await startLink();
    setBusy(false);
    if (u) {
      setUrl(u);
      window.open(u, '_blank', 'noopener');
    } else setMsg(he ? 'לא הצלחנו ליצור קישור כרגע. נסו שוב בעוד רגע.' : 'Could not create a link right now. Try again shortly.');
  };

  const disconnect = async () => {
    setBusy(true);
    await unlink();
    setBusy(false);
    setMsg(he ? 'נותק.' : 'Disconnected.');
    refresh();
  };

  const test = async () => {
    setMsg(null);
    const ok = await sendTest();
    setMsg(ok ? (he ? 'נשלחה הודעת בדיקה לטלגרם.' : 'Test message sent.') : he ? 'השליחה נכשלה.' : 'Sending failed.');
  };

  return (
    <section className="sc-section telegram">
      <h3 className="sc-title"><Send size={16} /> {he ? 'התראות בטלגרם' : 'Telegram alerts'}</h3>
      {!loaded ? (
        <p className="sc-note">{he ? 'בודק...' : 'Checking...'}</p>
      ) : !status ? (
        <p className="sc-note">{he ? 'השרת לא זמין כרגע.' : 'The server is not available right now.'}</p>
      ) : !status.configured ? (
        <p className="sc-note">
          {he
            ? 'שליחה לטלגרם לא הוגדרה בשרת הזה. מי שמפעיל את האתר צריך ליצור בוט ב-BotFather ולהגדיר את המשתנה TELEGRAM_BOT_TOKEN.'
            : 'Telegram is not set up on this server. The site operator needs to create a bot with BotFather and set TELEGRAM_BOT_TOKEN.'}
        </p>
      ) : status.receiving === false && !linked ? (
        <p className="sc-note">
          {he
            ? 'הבוט מוגדר, אבל השרת לא מקבל ממנו הודעות כרגע: תוכנה אחרת משתמשת באותו בוט, או שמוגדר לו webhook. לכן אי אפשר להשלים חיבור. מי שמפעיל את האתר צריך לעצור את התוכנה האחרת או להסיר את ה-webhook.'
            : 'The bot is set up, but the server is not receiving its messages: another program uses the same bot, or it has a webhook. Linking cannot finish until the site operator stops the other program or removes the webhook.'}
        </p>
      ) : linked ? (
        <>
          <p className="tg-linked">
            {he ? `מחובר לטלגרם${status.bot ? ` דרך @${status.bot}` : ''}. ההתראות נבדקות בשרת כל 5 דקות ונשלחות גם כשהאתר סגור.` : `Linked to Telegram${status.bot ? ` via @${status.bot}` : ''}. Alerts are checked on the server every 5 minutes and sent even when the site is closed.`}
          </p>
          <p className="sc-note">
            {he
              ? `ההתראות, התיק הווירטואלי וההתקדמות בשיעורים משותפים לכל המכשירים שמחוברים לצ'אט הזה${account && account.devices > 1 ? ` (${account.devices} מכשירים)` : ''}. כדי להוסיף מכשיר, פותחים בו את האתר ולוחצים שם "חיבור לטלגרם".`
              : `Alerts, the virtual portfolio and lesson progress are shared by every device linked to this chat${account && account.devices > 1 ? ` (${account.devices} devices)` : ''}. To add a device, open the site there and press "Connect Telegram".`}
          </p>
          {account?.backupAt && getBackup() && (
            <div className="tg-backup" role="status">
              <p>
                {he
                  ? 'התיק הווירטואלי במכשיר הזה היה שונה מהתיק המשותף, ולכן מוצג עכשיו התיק המשותף. העותק מהמכשיר הזה נשמר.'
                  : "This device's virtual portfolio differed from the shared one, so the shared one is shown. This device's copy was kept."}
              </p>
              <div className="quick-adds">
                <button type="button" className="mini-btn" onClick={restoreBackup}>{he ? 'להחזיר את העותק מהמכשיר הזה' : "Use this device's copy"}</button>
                <button type="button" className="mini-btn" onClick={dismissBackup}>{he ? 'להשאיר את התיק המשותף' : 'Keep the shared one'}</button>
              </div>
            </div>
          )}
          {!hasRules && <p className="sc-note">{he ? 'עוד אין התראות להפעיל. הוסיפו התראה למעלה.' : 'No alerts yet. Add one above.'}</p>}
          <div className="quick-adds">
            <button type="button" className="mini-btn" onClick={test} disabled={busy}>{he ? 'שליחת הודעת בדיקה' : 'Send a test message'}</button>
            <button type="button" className="mini-btn danger" onClick={disconnect} disabled={busy}>{he ? 'ניתוק' : 'Disconnect'}</button>
          </div>
        </>
      ) : waiting ? (
        <>
          <p>{he ? 'בטלגרם, לחצו על "Start" (או "התחל") בצ\'אט עם הבוט. החלון הזה יתעדכן לבד כשהחיבור יושלם.' : 'In Telegram, press "Start" in the chat with the bot. This window updates by itself once linked.'}</p>
          <div className="quick-adds">
            <a className="mini-btn" href={url!} target="_blank" rel="noopener noreferrer">{he ? 'פתיחת הבוט בטלגרם' : 'Open the bot in Telegram'}</a>
            <button type="button" className="mini-btn" onClick={() => setUrl(null)}>{he ? 'ביטול' : 'Cancel'}</button>
          </div>
          <p className="sc-note">{he ? 'הקישור תקף ל-15 דקות ומתאים לחיבור אחד.' : 'The link works once, for 15 minutes.'}</p>
        </>
      ) : (
        <>
          <p className="sc-note">
            {he
              ? 'בלי טלגרם, ההתראות נבדקות רק כשהאתר פתוח. אחרי חיבור, השרת בודק אותן כל 5 דקות ושולח הודעה לצ\'אט שלך. לא צריך להירשם לאתר: החיבור נשמר בדפדפן הזה.'
              : 'Without Telegram, alerts are checked only while the site is open. Once linked, the server checks them every 5 minutes and messages your chat. No sign-up: the link is kept in this browser.'}
          </p>
          <button type="button" className="primary-btn" onClick={connect} disabled={busy}><Send size={15} /> {he ? 'חיבור לטלגרם' : 'Connect Telegram'}</button>
        </>
      )}
      {msg && <p className="alert-added" role="status">{msg}</p>}
    </section>
  );
}
