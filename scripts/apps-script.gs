/**
 * SBL Distribution Engine: Gmail reply sync (Google Apps Script)
 *
 * SETUP (5 min, using the same Gmail account as GMAIL_USER):
 * 1. Go to https://script.google.com → New project → paste this file.
 * 2. Project Settings (gear icon) → Script properties → add:
 *      APP_URL      = https://<your-app>.vercel.app   (no trailing slash)
 *      SYNC_SECRET  = <same value as SYNC_SECRET in the app's env>
 * 3. Run `syncReplies` once from the editor → approve the Gmail permission prompt.
 * 4. Triggers (clock icon) → Add trigger → function `syncReplies` → Time-driven →
 *    Minutes timer → Every 15 minutes → Save.
 * 5. Optional for the demo: run `syncReplies` manually right after someone replies.
 */

function syncReplies() {
  var props = PropertiesService.getScriptProperties();
  var appUrl = props.getProperty('APP_URL');
  var secret = props.getProperty('SYNC_SECRET');
  if (!appUrl || !secret) throw new Error('Set APP_URL and SYNC_SECRET in Script properties');

  var me = Session.getActiveUser().getEmail().toLowerCase();
  var seen = JSON.parse(props.getProperty('SEEN_IDS') || '[]');
  var threads = GmailApp.search('newer_than:2d "Ref: SBL-"', 0, 50);
  var sent = 0;

  threads.forEach(function (thread) {
    thread.getMessages().forEach(function (msg) {
      var id = msg.getId();
      if (seen.indexOf(id) !== -1) return;
      var fromRaw = msg.getFrom();                       // "Name <a@b.com>"
      var match = fromRaw.match(/<([^>]+)>/);
      var fromEmail = (match ? match[1] : fromRaw).toLowerCase().trim();
      var name = match ? fromRaw.replace(/<[^>]+>/, '').replace(/"/g, '').trim() : '';
      // Skip our own outgoing campaign emails, but keep replies sent from another address.
      var body = msg.getPlainBody() || '';
      var refMatch = body.match(/Ref:\s*(SBL-[A-Za-z0-9_-]+)/) || msg.getSubject().match(/(SBL-[A-Za-z0-9_-]+)/);
      var isOriginal = fromEmail === me && !/^re:/i.test(msg.getSubject());
      if (isOriginal || !refMatch) { seen.push(id); return; }

      var snippet = body.split(/\nOn .+wrote:\n/)[0].slice(0, 1000).trim(); // drop quoted text
      var payload = {
        messageId: id, threadId: thread.getId(), from: fromEmail, name: name,
        subject: msg.getSubject(), snippet: snippet,
        date: msg.getDate().toISOString(), ref: refMatch[1]
      };
      var res = UrlFetchApp.fetch(appUrl + '/api/ingest/email', {
        method: 'post', contentType: 'application/json',
        headers: { 'x-sync-secret': secret },
        payload: JSON.stringify(payload), muteHttpExceptions: true
      });
      if (res.getResponseCode() < 300) { seen.push(id); sent++; }
      else Logger.log('Ingest failed ' + res.getResponseCode() + ': ' + res.getContentText());
    });
  });

  props.setProperty('SEEN_IDS', JSON.stringify(seen.slice(-500)));
  UrlFetchApp.fetch(appUrl + '/api/sync', {
    method: 'post', headers: { 'x-sync-secret': secret }, muteHttpExceptions: true
  });
  Logger.log('Replies sent to app: ' + sent);
}
