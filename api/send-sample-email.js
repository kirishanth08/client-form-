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

  const brevoKey = process.env.BREVO_API_KEY;
  const senderAddr = process.env.BREVO_SENDER_EMAIL || process.env.CRM_INBOX_EMAIL;
  const targetInbox = process.env.CRM_INBOX_EMAIL || senderAddr;

  if (!brevoKey || !senderAddr || !targetInbox) {
    return res.status(500).json({
      success: false,
      error: {
        message:
          'Server missing BREVO_API_KEY, BREVO_SENDER_EMAIL, or CRM_INBOX_EMAIL in Vercel Environment Variables.',
      },
    });
  }

  try {
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': brevoKey,
      },
      body: JSON.stringify({
        sender: { name: `${senderName} (RFQ)`, email: senderAddr },
        replyTo: { name: senderName, email: senderEmail },
        to: [{ email: targetInbox }],
        subject,
        textContent: `${messageBody}\n\n--\nSender: ${senderName} (${senderEmail})`,
      }),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data?.message || `Brevo API error (${resp.status})`);
    }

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
