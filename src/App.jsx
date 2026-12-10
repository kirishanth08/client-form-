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

const EMAIL_TEMPLATES = [
  {
    id: 'bulk_quote',
    label: 'Bulk Fastener Quotation',
    subject: 'RFQ: Need GST Quotation for Industrial Fasteners',
    senderName: 'Karthik Sundaram',
    companyName: 'Sri Murugan Engineering Works',
    mobileNumber: '9842145678',
    quantity: '50',
    quantityUnit: 'box',
    buildBody: ({ senderName, companyName, mobileNumber, productName, quantity, quantityUnit }) =>
      `Hello Sales Team,\n\nWe require a GST quotation for ${quantity || 50} ${quantityUnit || 'box'} of ${
        productName || 'M12 High Tensile Hex Head Bolt (Grade 8.8, 50mm)'
      }.\n\nCompany: ${companyName || 'Sri Murugan Engineering Works'}\nContact: ${
        senderName || 'Karthik Sundaram'
      }\nPhone: ${mobileNumber || '9842145678'}\n\nPlease share your best rate and delivery timeline to Coimbatore.`,
  },
  {
    id: 'flange_nut',
    label: 'Stainless Steel Nut Repeat Order',
    subject: 'Urgent Requirement: SS 304 Flange Nuts',
    senderName: 'Aravind Krishnan',
    companyName: 'Lakshmi Precision Components',
    mobileNumber: '9894012345',
    quantity: '30',
    quantityUnit: 'box',
    buildBody: ({ senderName, companyName, mobileNumber, productName, quantity, quantityUnit }) =>
      `Dear Team,\n\nKindly send quote for ${quantity || 30} ${quantityUnit || 'box'} of ${
        productName || 'M10 Stainless Steel Flange Nut (SS 304)'
      } for dispatch this week.\n\nFirm: ${companyName || 'Lakshmi Precision Components'}\nName: ${
        senderName || 'Aravind Krishnan'
      }\nMobile: ${mobileNumber || '9894012345'}`,
  },
  {
    id: 'dealer_enquiry',
    label: 'Authorized Dealer / Tier Price Enquiry',
    subject: 'Dealer Rate Enquiry — Monthly Stock Requirement',
    senderName: 'Senthil Nathan',
    companyName: 'Kovai Hardware & Mill Stores',
    mobileNumber: '9789054321',
    quantity: '100',
    quantityUnit: 'kg',
    buildBody: ({ senderName, companyName, mobileNumber, productName, quantity, quantityUnit }) =>
      `Hi,\n\nWe are looking for wholesale/distributor pricing for ${quantity || 100} ${quantityUnit || 'kg'} of ${
        productName || 'Heavy Duty Spring Washer 16mm (Zinc Plated)'
      }.\n\nCompany: ${companyName || 'Kovai Hardware & Mill Stores'}\nContact Person: ${
        senderName || 'Senthil Nathan'
      }\nPhone: ${mobileNumber || '9789054321'}\n\nPlease call back with dealer tier terms.`,
  },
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
  const [mode, setMode] = useState('rfq'); // 'rfq' | 'email'
  const [company, setCompany] = useState(null);
  const [products, setProducts] = useState([]);
  const [metaLoaded, setMetaLoaded] = useState(false);

  // Web RFQ state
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

  // Sample Email Lead state
  const initialTpl = EMAIL_TEMPLATES[0];
  const [emailForm, setEmailForm] = useState({
    templateId: initialTpl.id,
    senderName: initialTpl.senderName,
    senderEmail: '',
    companyName: initialTpl.companyName,
    mobileNumber: initialTpl.mobileNumber,
    productName: '',
    quantity: initialTpl.quantity,
    quantityUnit: initialTpl.quantityUnit,
    subject: initialTpl.subject,
    body: initialTpl.buildBody(initialTpl),
  });
  const [emailSending, setEmailSending] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailSentResult, setEmailSentResult] = useState(null);

  useEffect(() => {
    fetch('/api/rfq-meta')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && json.data) {
          setCompany(json.data.company || null);
          const prods = Array.isArray(json.data.products) ? json.data.products : [];
          setProducts(prods);
          if (prods.length > 0) {
            setEmailForm((prev) => {
              const firstName = prods[0].name;
              const tpl = EMAIL_TEMPLATES.find((t) => t.id === prev.templateId) || EMAIL_TEMPLATES[0];
              const nextState = { ...prev, productName: prev.productName || firstName };
              return { ...nextState, body: tpl.buildBody(nextState) };
            });
          }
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

  const applyEmailTemplate = (tplId) => {
    const tpl = EMAIL_TEMPLATES.find((t) => t.id === tplId) || EMAIL_TEMPLATES[0];
    setEmailForm((prev) => {
      const next = {
        ...prev,
        templateId: tpl.id,
        senderName: tpl.senderName,
        companyName: tpl.companyName,
        mobileNumber: tpl.mobileNumber,
        quantity: tpl.quantity,
        quantityUnit: tpl.quantityUnit,
        subject: tpl.subject,
      };
      next.body = tpl.buildBody(next);
      return next;
    });
    setEmailError('');
  };

  const updateEmailField = (field, value) => {
    setEmailForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field !== 'subject' && field !== 'body') {
        const tpl = EMAIL_TEMPLATES.find((t) => t.id === next.templateId) || EMAIL_TEMPLATES[0];
        next.body = tpl.buildBody(next);
      }
      return next;
    });
    if (emailError) setEmailError('');
  };

  const handleSendSampleEmail = async (e) => {
    e.preventDefault();
    const senderEmail = String(emailForm.senderEmail || '').trim();
    if (!senderEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
      setEmailError('Please enter a valid Sender Email address.');
      return;
    }
    if (!String(emailForm.body || '').trim()) {
      setEmailError('Email body cannot be empty.');
      return;
    }

    setEmailSending(true);
    setEmailError('');
    try {
      const resp = await fetch('/api/send-sample-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: emailForm.senderName.trim(),
          senderEmail,
          subject: emailForm.subject.trim(),
          body: emailForm.body.trim(),
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success) {
        throw new Error(json?.error?.message || 'Could not send sample email.');
      }
      setEmailSentResult(json.data);
    } catch (err) {
      setEmailError(err?.message || 'Could not send sample email.');
    } finally {
      setEmailSending(false);
    }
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

        <div className="tabs-bar" role="tablist" aria-label="RFQ Submission Mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'rfq'}
            className="tab-btn"
            onClick={() => setMode('rfq')}
          >
            Submit Web RFQ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'email'}
            className="tab-btn"
            onClick={() => setMode('email')}
          >
            Send Sample Email Lead
          </button>
        </div>

        {mode === 'email' ? (
          emailSentResult ? (
            <section className="card success-box" aria-live="polite">
              <div className="success-badge" aria-hidden="true">✓</div>
              <h2 className="heading">Sample Inquiry Email Sent!</h2>
              <p className="lead-text">
                Sent from <strong>{emailSentResult.senderEmail}</strong> to your CRM inbox (
                <strong>{emailSentResult.targetInbox}</strong>). The CRM’s live IMAP poller will automatically convert it into an <strong>Email Lead</strong> within 2 minutes (or click <em>Sync Email Leads Now</em> in CRM).
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setEmailSentResult(null)}
              >
                Send Another Sample Email
              </button>
            </section>
          ) : (
            <section className="card">
              <span className="pill">Live Email → CRM Test</span>
              <h2 className="heading">Send Sample Email Lead</h2>
              <p className="lead-text">
                Pick a sample email template, enter a sender email, and send it to your CRM inbox. It will be picked up automatically by the IMAP poller as a live client enquiry.
              </p>

              {emailError && (
                <div role="alert" aria-live="assertive" className="alert-error">
                  {emailError}
                </div>
              )}

              <form onSubmit={handleSendSampleEmail} noValidate>
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="tpl-select">Sample Mail Template</label>
                    <select
                      id="tpl-select"
                      value={emailForm.templateId}
                      onChange={(e) => applyEmailTemplate(e.target.value)}
                    >
                      {EMAIL_TEMPLATES.map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="tpl-sender-email">
                      Sender Email (Buyer) <span className="req" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="tpl-sender-email"
                      type="email"
                      required
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={emailForm.senderEmail}
                      onChange={(e) => updateEmailField('senderEmail', e.target.value)}
                      placeholder="buyer@company.com"
                    />
                  </div>
                </div>

                <div className="grid-3">
                  <div className="field">
                    <label htmlFor="tpl-sender-name">Sender Name</label>
                    <input
                      id="tpl-sender-name"
                      type="text"
                      value={emailForm.senderName}
                      onChange={(e) => updateEmailField('senderName', e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="tpl-company">Company / Firm</label>
                    <input
                      id="tpl-company"
                      type="text"
                      value={emailForm.companyName}
                      onChange={(e) => updateEmailField('companyName', e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="tpl-mobile">Buyer Mobile (+91)</label>
                    <input
                      id="tpl-mobile"
                      type="tel"
                      inputMode="tel"
                      value={emailForm.mobileNumber}
                      onChange={(e) => updateEmailField('mobileNumber', e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid-3">
                  <div className="field">
                    <label htmlFor="tpl-product">Product / Item</label>
                    <select
                      id="tpl-product"
                      value={emailForm.productName}
                      onChange={(e) => {
                        const val = e.target.value;
                        const match = products.find((p) => p.name === val);
                        const unitMap = { metre: 'mtr', litre: 'ltr' };
                        const mapped = match?.unit ? (unitMap[match.unit] || match.unit) : null;
                        setEmailForm((prev) => {
                          const next = {
                            ...prev,
                            productName: val,
                            ...(mapped && UNITS.includes(mapped) ? { quantityUnit: mapped } : {}),
                          };
                          const tpl = EMAIL_TEMPLATES.find((t) => t.id === next.templateId) || EMAIL_TEMPLATES[0];
                          next.body = tpl.buildBody(next);
                          return next;
                        });
                      }}
                    >
                      <option value="">
                        {metaLoaded && products.length > 0 ? 'Select item...' : 'Default template item'}
                      </option>
                      {products.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.code} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor="tpl-qty">Quantity</label>
                    <input
                      id="tpl-qty"
                      type="number"
                      min="1"
                      value={emailForm.quantity}
                      onChange={(e) => updateEmailField('quantity', e.target.value)}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="tpl-unit">Unit</label>
                    <select
                      id="tpl-unit"
                      value={emailForm.quantityUnit}
                      onChange={(e) => updateEmailField('quantityUnit', e.target.value)}
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="tpl-subject">Email Subject</label>
                  <input
                    id="tpl-subject"
                    type="text"
                    value={emailForm.subject}
                    onChange={(e) => updateEmailField('subject', e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="tpl-body">Email Message Preview (Editable)</label>
                  <textarea
                    id="tpl-body"
                    rows={6}
                    value={emailForm.body}
                    onChange={(e) => updateEmailField('body', e.target.value)}
                  />
                </div>

                <div className="actions">
                  <span className="hint">Delivers to your CRM monitored inbox as a real unread email</span>
                  <button type="submit" className="btn-primary" disabled={emailSending}>
                    {emailSending ? 'Sending Email...' : 'Send Sample Email'}
                  </button>
                </div>
              </form>
            </section>
          )
        ) : submitted ? (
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
