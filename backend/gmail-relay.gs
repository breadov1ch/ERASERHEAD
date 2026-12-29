// Google Apps Script: отправляет письма сайта из Gmail того аккаунта, в котором развёрнут.
// Бесплатный Render блокирует SMTP, поэтому бэкенд обращается к этому скрипту по HTTPS.
//
// 1. script.google.com -> New project, вставить этот файл вместо содержимого Code.gs.
// 2. Заменить SECRET на свою длинную случайную строку (в репозиторий её не коммитить).
// 3. Deploy -> New deployment -> Web app. Execute as: Me. Who has access: Anyone.
// 4. На Render задать GmailScript__Url (адрес .../exec) и GmailScript__Secret (та же строка).

const SECRET = 'ЗАМЕНИ_НА_СВОЙ_СЕКРЕТ';

function doPost(e) {
  try {
    const mail = JSON.parse(e.postData.contents);
    if (SECRET.indexOf('ЗАМЕНИ') === 0 || mail.secret !== SECRET) {
      return reply({ ok: false, error: 'неверный секрет' });
    }
    // только один получатель, чтобы через форму сайта нельзя было разослать письмо списку
    if (/[,;]/.test(mail.to)) {
      return reply({ ok: false, error: 'неверный адрес получателя' });
    }
    MailApp.sendEmail({ to: mail.to, subject: mail.subject, htmlBody: mail.html, name: 'ERASERHEAD' });
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

function reply(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
