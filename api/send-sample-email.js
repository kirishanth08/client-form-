import nodemailer from 'nodemailer';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: { message: 'Method not allowed' } });
  }

  const body = req.body || {};
  if (body.website_hp && String(body.website_hp).trim() !== '') {
    return res.status(200).json({ success: true, data: { sent: true } });
  }

  const senderEmail = String(body.senderEmail || '').trim().toLowerCase();
  const senderName = String(body.senderName || 'Test Buyer').trim();
  const subject = String(body.subject || 'Product Quote Enquiry').trim();
  const messageBody = String(body.body || '').trim();

  if (!senderEmail || !senderEmail.includes('@')) {
    return res.status(400).json({ success: false, error: { message: 'Valid sender email is required.' } });
  }
  if (!messageBody) {
    return res.status(400).json({ success: false, error: { message: 'Email body is required.' } });
  }

  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const targetInbox = process.env.CRM_INBOX_EMAIL || smtpUser;

  if (!smtpUser || !smtpPass || !targetInbox) {
    return res.status(500).json({
      success: false,
      error: {
        message: 'Server missing SMTP_USER or SMTP_PASS in Vercel Environment Variables.',
      },
    });
  }

  try {
    const port = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: `"${senderName} (RFQ)" <${smtpUser}>`,
      replyTo: `"${senderName}" <${senderEmail}>`,
      to: targetInbox,
      subject,
      text: `${messageBody}\n\n--\nSender: ${senderName} (${senderEmail})`,
    });

    return res.status(200).json({
      success: true,
      data: { sent: true, targetInbox, senderEmail, subject },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { message: err?.message || 'Could not send sample email.' },
    });
  }
}
