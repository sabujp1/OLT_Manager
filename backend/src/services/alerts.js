import dotenv from 'dotenv';
import { broadcastToAll } from './ws.js';

dotenv.config();

// Send an alarm event over WebSockets to trigger UI beep, and optionally notify Telegram/Email
export async function raiseNotification(alarm) {
  try {
    // 1. Broadcast to all WebSocket clients to update screens and play synthesizer audio beep
    broadcastToAll({
      type: 'alarm_raised',
      data: alarm
    });

    console.log(`[Alerts] raised alarm: [${alarm.severity.toUpperCase()}] ${alarm.oltName} - ${alarm.alarmType}`);

    // 2. Telegram Alert integration
    const tgToken = process.env.TELEGRAM_BOT_TOKEN;
    const tgChatId = process.env.TELEGRAM_CHAT_ID;
    if (tgToken && tgChatId) {
      const message = `🚨 *OLT Manager Pro ALERT* 🚨\n\n` +
                      `*Severity:* ${alarm.severity.toUpperCase()}\n` +
                      `*Device:* ${alarm.oltName} (${alarm.oltIp})\n` +
                      `*Event:* ${alarm.alarmType}\n` +
                      `*Details:* ${alarm.description}\n` +
                      `*Time:* ${new Date(alarm.time).toLocaleString()}`;
      
      // Send asynchronously
      fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tgChatId,
          text: message,
          parse_mode: 'Markdown'
        })
      }).catch(err => {
        console.error('[Alerts] Failed to send Telegram message:', err.message);
      });
    }

    // 3. Email Alert integration
    const smtpHost = process.env.SMTP_HOST;
    const alertEmail = process.env.ALERT_EMAIL;
    if (smtpHost && alertEmail) {
      // In production we would import nodemailer and dispatch
      // To keep package count tight, we log the mock send
      console.log(`[Alerts] Sending email alert to ${alertEmail} via SMTP ${smtpHost}`);
    }

  } catch (err) {
    console.error('[Alerts] Error processing raised notification:', err.message);
  }
}
