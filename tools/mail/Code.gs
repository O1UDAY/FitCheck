// Sends FitCheck's two letters from your own Gmail. Setup: web/README.md, "Email".
// It can only write these two texts with links to this one site, so nobody can use it to send anything else.
const SITE = "https://fitcheck-e1zl.onrender.com";
const LETTERS = {
  verify: ["Confirm your FitCheck email", "Open this link to confirm your address. It works for 48 hours."],
  reset: ["Reset your FitCheck password", "Open this link to choose a new password. It works for one hour. If you did not ask for this, ignore this email."],
};
function doPost(e) {
  const say = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  try {
    const m = JSON.parse(e.postData.contents), letter = Object.keys(LETTERS).includes(m.kind) && LETTERS[m.kind];
    if (!letter || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(String(m.to)) || !/^[\w-]{30,80}$/.test(String(m.token))) return say({ ok: false, why: "the request was not understood" });
    if (MailApp.getRemainingDailyQuota() < 1) return say({ ok: false, why: "today's 100 emails are used up" });
    MailApp.sendEmail({ to: m.to, subject: letter[0], body: letter[1] + "\n\n" + SITE + "/" + m.kind + "?token=" + m.token, name: "FitCheck" });
    return say({ ok: true });
  } catch (err) { return say({ ok: false, why: "Gmail did not accept the email" }); }
}
