import { createClient } from '@supabase/supabase-js';

const VALID_UNITS = ['pcs', 'kg', 'box', 'mtr', 'ltr', 'set'];

function normalizeIndianMobile(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+${digits}`;
}

function isValidIndianMobile(normalized) {
  return /^\+91[6-9]\d{9}$/.test(normalized);
}

function isValidGstin(gstin) {
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin);
}

async function generateEnquiryNumber(supabase, companyId) {
  const year = new Date().getFullYear();
  const { count } = await supabase
    .from('enquiries')
    .select('id', { head: true, count: 'exact' })
    .eq('company_id', companyId);

  const next = Number(count || 0) + 1;
  return `ENQ-${year}-${String(next).padStart(4, '0')}`;
}

async function broadcastNewLead(supabase, payload) {
  try {
    const channel = supabase.channel('crm-live-leads');
    await channel.subscribe();
    await channel.send({
      type: 'broadcast',
      event: 'new-lead',
      payload,
    });
    await supabase.removeChannel(channel);
  } catch {
    // Best-effort realtime broadcast; database insert already succeeded
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: { message: 'Method not allowed' } });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({
      success: false,
      error: { message: 'Server missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.' },
    });
  }

  const body = req.body || {};

  // Honeypot anti-spam trap
  if (body.website_hp && String(body.website_hp).trim() !== '') {
    return res.status(200).json({ success: true, data: { accepted: true, enquiryNumber: null } });
  }

  const customerName = String(body.customerName || '').trim();
  if (!customerName || customerName.length < 2) {
    return res.status(400).json({ success: false, error: { message: 'Customer name is required.' } });
  }

  const mobileNumber = normalizeIndianMobile(body.mobileNumber);
  if (!isValidIndianMobile(mobileNumber)) {
    return res.status(400).json({
      success: false,
      error: { message: 'Enter a valid 10-digit Indian mobile number.' },
    });
  }

  const gstin = String(body.gstin || '').trim().toUpperCase();
  if (gstin && !isValidGstin(gstin)) {
    return res.status(400).json({ success: false, error: { message: 'Invalid 15-character GSTIN format.' } });
  }

  const rawEnquiryText = String(body.rawEnquiryText || '').trim();
  if (!rawEnquiryText) {
    return res.status(400).json({ success: false, error: { message: 'Requirement details are required.' } });
  }

  const quantity = Math.max(0, Number(body.quantity || 0) || 0);
  const quantityUnit = VALID_UNITS.includes(String(body.quantityUnit || 'pcs').trim())
    ? String(body.quantityUnit || 'pcs').trim()
    : 'pcs';

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    let companyId = body.companyId || process.env.PUBLIC_RFQ_COMPANY_ID || null;
    if (!companyId) {
      const { data: comp } = await supabase
        .from('companies')
        .select('id')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      companyId = comp?.id || null;
    }

    if (!companyId) {
      return res.status(404).json({ success: false, error: { message: 'No active company configured.' } });
    }

    // Match existing customer by mobile or GSTIN if present
    let customerId = null;
    const { data: custMatch } = await supabase
      .from('customers')
      .select('id')
      .eq('company_id', companyId)
      .or(gstin ? `gstin.eq.${gstin}` : `name.ilike.%${customerName}%`)
      .limit(1)
      .maybeSingle();
    if (custMatch?.id) customerId = custMatch.id;

    // Pick an active salesperson/manager for round-robin default assignment
    let assignedTo = null;
    const { data: staff } = await supabase
      .from('users')
      .select('id')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .in('role_key', ['sales_exec', 'sales_manager', 'admin'])
      .limit(1)
      .maybeSingle();
    if (staff?.id) assignedTo = staff.id;

    const enquiryNumber = await generateEnquiryNumber(supabase, companyId);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

    const { data: created, error: insErr } = await supabase
      .from('enquiries')
      .insert({
        company_id: companyId,
        enquiry_number: enquiryNumber,
        source: 'website',
        customer_name: customerName,
        company_name: String(body.companyName || '').trim() || null,
        mobile_number: mobileNumber,
        email: String(body.email || '').trim().toLowerCase() || null,
        city: String(body.city || '').trim() || null,
        state: String(body.state || '').trim() || null,
        gstin: gstin || null,
        raw_enquiry_text: rawEnquiryText,
        product_name: String(body.productName || '').trim() || null,
        quantity,
        quantity_unit: quantityUnit,
        is_ai_extracted: false,
        is_confirmed_by_human: false,
        status: 'new',
        assigned_to: assignedTo,
        assigned_at: assignedTo ? new Date().toISOString() : null,
        sla_breached: false,
        next_followup_date: tomorrow,
        customer_id: customerId,
      })
      .select('id, enquiry_number, status, customer_name, product_name')
      .single();

    if (insErr) throw insErr;

    await supabase.from('enquiry_messages').insert({
      company_id: companyId,
      enquiry_id: created.id,
      sender_type: 'customer',
      message_type: 'text',
      body: rawEnquiryText,
      sent_at: new Date().toISOString(),
    });

    await broadcastNewLead(supabase, {
      id: created.id,
      enquiryNumber: created.enquiry_number,
      customerName: created.customer_name,
      productName: created.product_name,
      source: 'website',
      createdAt: new Date().toISOString(),
    });

    return res.status(201).json({
      success: true,
      data: {
        id: created.id,
        enquiryNumber: created.enquiry_number,
        status: created.status,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { message: err?.message || 'Could not submit RFQ.' },
    });
  }
}
