import React, { useEffect, useRef, useState } from 'react';

const UNITS = ['pcs', 'kg', 'box', 'mtr', 'ltr', 'set'];
const STATES = [
  'Tamil Nadu',
  'Karnataka',
  'Kerala',
  'Maharashtra',
  'Andhra Pradesh',
  'Telangana',
  'Gujarat',
  'Delhi',
  'West Bengal',
  'Rajasthan',
  'Uttar Pradesh',
  'Other',
];

function validateField(name, value) {
  const v = String(value || '').trim();
  if (name === 'customerName') {
    if (!v) return 'Please enter your full name.';
    if (v.length < 2) return 'Name must be at least 2 characters.';
  }
  if (name === 'mobileNumber') {
    const digits = v.replace(/\D/g, '');
    const ten = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
    if (!/^[6-9]\d{9}$/.test(ten)) return 'Enter a valid 10-digit Indian mobile number.';
  }
  if (name === 'email' && v) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid email address.';
  }
  if (name === 'gstin' && v) {
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(v)) {
      return 'Enter a valid 15-character GSTIN.';
    }
  }
  if (name === 'rawEnquiryText' && !v) {
    return 'Please describe the items or requirement you need a quote for.';
  }
  return '';
}

export default function App() {
  const [company, setCompany] = useState(null);
  const [products, setProducts] = useState([]);
  const [metaLoaded, setMetaLoaded] = useState(false);

  const [form, setForm] = useState({
    customerName: '',
    companyName: '',
    mobileNumber: '',
    email: '',
    city: '',
    state: 'Tamil Nadu',
    gstin: '',
    productName: '',
    quantity: '',
    quantityUnit: 'pcs',
    rawEnquiryText: '',
    website_hp: '',
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(null);
  const fieldRefs = useRef({});

  useEffect(() => {
    fetch('/api/rfq-meta')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && json.data) {
          setCompany(json.data.company || null);
          setProducts(Array.isArray(json.data.products) ? json.data.products : []);
        }
      })
      .catch(() => {})
      .finally(() => setMetaLoaded(true));
  }, []);

  const handleChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
    if (submitError) setSubmitError('');
  };

  const handleBlur = (name) => {
    const err = validateField(name, form[name]);
    if (err) setErrors((prev) => ({ ...prev, [name]: err }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const check = ['customerName', 'mobileNumber', 'email', 'gstin', 'rawEnquiryText'];
    const nextErrors = {};
    for (const f of check) {
      const msg = validateField(f, form[f]);
      if (msg) nextErrors[f] = msg;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const first = check.find((f) => nextErrors[f]);
      if (first && fieldRefs.current[first]) fieldRefs.current[first].focus();
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const resp = await fetch('/api/submit-rfq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: company?.id || undefined,
          customerName: form.customerName.trim(),
          companyName: form.companyName.trim(),
          mobileNumber: form.mobileNumber.trim(),
          email: form.email.trim() || undefined,
          city: form.city.trim(),
          state: form.state.trim(),
          gstin: form.gstin.trim().toUpperCase() || undefined,
          productName: form.productName.trim(),
          quantity: Number(form.quantity || 0),
          quantityUnit: form.quantityUnit,
          rawEnquiryText: form.rawEnquiryText.trim(),
          website_hp: form.website_hp,
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success) {
        throw new Error(json?.error?.message || 'Submission failed.');
      }
      setSubmitted(json.data);
    } catch (err) {
      setSubmitError(err?.message || 'Could not submit your quote request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmitted(null);
    setErrors({});
    setSubmitError('');
    setForm({
      customerName: '',
      companyName: '',
      mobileNumber: '',
      email: '',
      city: '',
      state: 'Tamil Nadu',
      gstin: '',
      productName: '',
      quantity: '',
      quantityUnit: 'pcs',
      rawEnquiryText: '',
      website_hp: '',
    });
  };

  return (
    <main className="page">
      <div className="container">
        <header className="card header-bar">
          <div className="brand-row">
            <div className="brand-icon" aria-hidden="true">PF</div>
            <div>
              <h1 className="title-sm">{company?.name || 'Premier Fasteners & Engineering Ltd'}</h1>
              <p className="subtitle">
                {company?.state ? `${company.state} · ` : ''}Direct Request for GST Quotation
              </p>
            </div>
          </div>
          <span className="pill">Live RFQ</span>
        </header>

        {submitted ? (
          <section className="card success-box" aria-live="polite">
            <div className="success-badge" aria-hidden="true">✓</div>
            <h2 className="heading">Quote Request Received!</h2>
            <p className="lead-text">
              Thank you, <strong>{form.customerName}</strong>. Your requirement has been sent straight to our sales team in real time.
            </p>
            {submitted.enquiryNumber && (
              <div className="ref-code">Reference: {submitted.enquiryNumber}</div>
            )}
            <div>
              <button type="button" className="btn-primary" onClick={resetForm}>
                Submit Another RFQ
              </button>
            </div>
          </section>
        ) : (
          <section className="card">
            <span className="pill">Instant Quote Desk</span>
            <h2 className="heading">Request a GST Quotation</h2>
            <p className="lead-text">
              Fill in your details and item requirements below. Our sales team responds within 15 minutes during business hours.
            </p>

            {submitError && (
              <div role="alert" aria-live="assertive" className="alert-error">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="hp-hidden" aria-hidden="true">
                <label htmlFor="website_hp">Leave blank</label>
                <input
                  id="website_hp"
                  name="website_hp"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.website_hp}
                  onChange={(e) => handleChange('website_hp', e.target.value)}
                />
              </div>

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="rfq-name">
                    Your Name <span className="req" aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={(el) => { fieldRefs.current.customerName = el; }}
                    id="rfq-name"
                    name="customerName"
                    type="text"
                    required
                    autoComplete="name"
                    enterKeyhint="next"
                    aria-invalid={Boolean(errors.customerName)}
                    aria-describedby={errors.customerName ? 'err-name' : undefined}
                    value={form.customerName}
                    onChange={(e) => handleChange('customerName', e.target.value)}
                    onBlur={() => handleBlur('customerName')}
                    placeholder="e.g. Rajesh Kumar"
                  />
                  {errors.customerName && <p id="err-name" className="error-text">{errors.customerName}</p>}
                </div>

                <div className="field">
                  <label htmlFor="rfq-company">Company / Firm Name</label>
                  <input
                    id="rfq-company"
                    name="companyName"
                    type="text"
                    autoComplete="organization"
                    enterKeyhint="next"
                    value={form.companyName}
                    onChange={(e) => handleChange('companyName', e.target.value)}
                    placeholder="e.g. Sri Murugan Engineering"
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="rfq-mobile">
                    Mobile Number (+91) <span className="req" aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={(el) => { fieldRefs.current.mobileNumber = el; }}
                    id="rfq-mobile"
                    name="mobileNumber"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    enterKeyhint="next"
                    aria-invalid={Boolean(errors.mobileNumber)}
                    aria-describedby={errors.mobileNumber ? 'err-mobile' : 'help-mobile'}
                    value={form.mobileNumber}
                    onChange={(e) => handleChange('mobileNumber', e.target.value)}
                    onBlur={() => handleBlur('mobileNumber')}
                    placeholder="9842145678"
                  />
                  {errors.mobileNumber ? (
                    <p id="err-mobile" className="error-text">{errors.mobileNumber}</p>
                  ) : (
                    <span id="help-mobile" className="hint">10-digit Indian mobile for quote follow-up</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="rfq-email">Email Address</label>
                  <input
                    ref={(el) => { fieldRefs.current.email = el; }}
                    id="rfq-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyhint="next"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'err-email' : undefined}
                    value={form.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    onBlur={() => handleBlur('email')}
                    placeholder="purchase@company.com"
                  />
                  {errors.email && <p id="err-email" className="error-text">{errors.email}</p>}
                </div>
              </div>

              <div className="grid-3">
                <div className="field">
                  <label htmlFor="rfq-city">City</label>
                  <input
                    id="rfq-city"
                    name="city"
                    type="text"
                    autoComplete="address-level2"
                    value={form.city}
                    onChange={(e) => handleChange('city', e.target.value)}
                    placeholder="Coimbatore"
                  />
                </div>

                <div className="field">
                  <label htmlFor="rfq-state">State</label>
                  <select
                    id="rfq-state"
                    name="state"
                    autoComplete="address-level1"
                    value={form.state}
                    onChange={(e) => handleChange('state', e.target.value)}
                  >
                    {STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="rfq-gstin">GSTIN (Optional)</label>
                  <input
                    ref={(el) => { fieldRefs.current.gstin = el; }}
                    id="rfq-gstin"
                    name="gstin"
                    type="text"
                    maxLength={15}
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    aria-invalid={Boolean(errors.gstin)}
                    aria-describedby={errors.gstin ? 'err-gstin' : undefined}
                    value={form.gstin}
                    onChange={(e) => handleChange('gstin', e.target.value.toUpperCase())}
                    onBlur={() => handleBlur('gstin')}
                    placeholder="33AABCP1234D1Z5"
                  />
                  {errors.gstin && <p id="err-gstin" className="error-text">{errors.gstin}</p>}
                </div>
              </div>

              <div className="grid-3">
                <div className="field">
                  <label htmlFor="rfq-product">Product / Item</label>
                  <select
                    id="rfq-product"
                    name="productName"
                    value={form.productName}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = products.find((p) => p.name === val);
                      const unitMap = { metre: 'mtr', litre: 'ltr' };
                      const mappedUnit = match?.unit ? (unitMap[match.unit] || match.unit) : null;
                      setForm((prev) => ({
                        ...prev,
                        productName: val,
                        ...(mappedUnit && UNITS.includes(mappedUnit) ? { quantityUnit: mappedUnit } : {}),
                      }));
                    }}
                  >
                    <option value="">
                      {metaLoaded
                        ? products.length > 0
                          ? 'Select an available item...'
                          : 'No catalog items available'
                        : 'Loading available items...'}
                    </option>
                    {products.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.code} — {p.name} ({p.unit})
                      </option>
                    ))}
                    <option value="Other / Custom Requirement">Other / Custom Requirement</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="rfq-qty">Quantity</label>
                  <input
                    id="rfq-qty"
                    name="quantity"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={form.quantity}
                    onChange={(e) => handleChange('quantity', e.target.value)}
                    placeholder="500"
                  />
                </div>

                <div className="field">
                  <label htmlFor="rfq-unit">Unit</label>
                  <select
                    id="rfq-unit"
                    name="quantityUnit"
                    value={form.quantityUnit}
                    onChange={(e) => handleChange('quantityUnit', e.target.value)}
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="rfq-details">
                  Requirement Details <span className="req" aria-hidden="true">*</span>
                </label>
                <textarea
                  ref={(el) => { fieldRefs.current.rawEnquiryText = el; }}
                  id="rfq-details"
                  name="rawEnquiryText"
                  required
                  aria-invalid={Boolean(errors.rawEnquiryText)}
                  aria-describedby={errors.rawEnquiryText ? 'err-details' : undefined}
                  value={form.rawEnquiryText}
                  onChange={(e) => handleChange('rawEnquiryText', e.target.value)}
                  onBlur={() => handleBlur('rawEnquiryText')}
                  placeholder="Mention sizes, grades, delivery location, or target timeline..."
                />
                {errors.rawEnquiryText && <p id="err-details" className="error-text">{errors.rawEnquiryText}</p>}
              </div>

              <div className="actions">
                <span className="hint">Direct submission to {company?.name || 'our sales desk'}</span>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Submitting RFQ...' : 'Submit Quote Request'}
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
