import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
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

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    let companyQuery = supabase
      .from('companies')
      .select('id, name, state, phone, email')
      .order('created_at', { ascending: true })
      .limit(1);

    if (process.env.PUBLIC_RFQ_COMPANY_ID) {
      companyQuery = supabase
        .from('companies')
        .select('id, name, state, phone, email')
        .eq('id', process.env.PUBLIC_RFQ_COMPANY_ID)
        .limit(1);
    }

    const { data: companies, error: compErr } = await companyQuery;
    if (compErr) throw compErr;

    const company = companies?.[0] || null;
    let products = [];

    if (company?.id) {
      const { data: prodRows } = await supabase
        .from('products')
        .select('id, code, name, unit')
        .eq('company_id', company.id)
        .eq('is_active', true)
        .order('name', { ascending: true })
        .limit(100);
      products = prodRows || [];
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ success: true, data: { company, products } });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { message: err?.message || 'Could not load RFQ metadata.' },
    });
  }
}
