/* AVPL Unified ERP v26 Add-Ons
 * Drop-in module: include <script src="./avpl-v26-addons.js"></script> right before </body> in index.html
 * Adds a floating "v26 Tools" bar for:
 *  1) Voice Input (Web Speech API, en-IN)
 *  2) Quick Command JSON Import (Qtn / SO / PO / Invoice)
 *  3) Paste Tally Invoice Parser (CGST/SGST vs IGST 18%)
 *  4) Expense Bill / Screenshot Compressor (JPG thumbnail)
 *  5) Vendor Quote Attachment Helper (JPG preview / PDF Drive link)
 */
(function () {
  if (window.__AVPL_V26_LOADED__) return;
  window.__AVPL_V26_LOADED__ = true;

  const STORAGE_KEY = 'avpl_v26_attachments';
  const loadStore = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"tallyInvoices":[],"expenses":[],"vendorQuotes":[],"imports":[]}'); }
    catch { return { tallyInvoices: [], expenses: [], vendorQuotes: [], imports: [] }; }
  };
  const saveStore = (s) => localStorage.setItem(STORAGE_KEY, JSON.stringify(s));

  // Floating launcher button
  const btn = document.createElement('button');
  btn.textContent = '⚡ v26 Tools';
  btn.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9999;background:#1e40af;color:#fff;border:none;border-radius:999px;padding:10px 16px;font:600 13px system-ui,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,0.3);cursor:pointer;';
  document.body.appendChild(btn);

  // Modal container
  const modal = document.createElement('div');
  modal.style.cssText = 'display:none;position:fixed;inset:0;z-index:10000;background:rgba(15,23,42,0.75);align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif;';
  modal.innerHTML = `
    <div style="background:#fff;color:#0f172a;width:100%;max-width:680px;max-height:90vh;overflow:auto;border-radius:12px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,0.4);">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:14px;">
        <h2 style="margin:0;font-size:18px;">AVPL Unified ERP — v26 Quick Tools</h2>
        <button id="av26-close" style="background:#e2e8f0;border:none;border-radius:6px;padding:4px 10px;cursor:pointer;font-weight:600;">Close</button>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">
        <button class="av26-tab" data-tab="import" style="padding:6px 12px;border-radius:6px;border:1px solid #cbd5e1;background:#1e40af;color:#fff;cursor:pointer;">Voice & JSON Import</button>
        <button class="av26-tab" data-tab="tally" style="padding:6px 12px;border-radius:6px;border:1px solid #cbd5e1;background:#f1f5f9;cursor:pointer;">Paste Tally Invoice</button>
        <button class="av26-tab" data-tab="expense" style="padding:6px 12px;border-radius:6px;border:1px solid #cbd5e1;background:#f1f5f9;cursor:pointer;">Expense Photo</button>
        <button class="av26-tab" data-tab="vendor" style="padding:6px 12px;border-radius:6px;border:1px solid #cbd5e1;background:#f1f5f9;cursor:pointer;">Vendor Quote PDF/JPG</button>
      </div>

      <!-- TAB 1: Voice & JSON Import -->
      <div id="av26-pane-import" class="av26-pane">
        <p style="font-size:13px;color:#475569;margin-top:0;">Speak (en-IN) or paste a Qtn / SO / PO / Invoice JSON snippet generated from chat. Preview before saving.</p>
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <button id="av26-mic" style="background:#0f766e;color:#fff;border:none;border-radius:6px;padding:6px 12px;cursor:pointer;">🎤 Start Voice (en-IN)</button>
          <span id="av26-mic-status" style="font-size:12px;color:#64748b;align-self:center;">Idle</span>
        </div>
        <textarea id="av26-import-text" rows="5" placeholder='Paste JSON or speak command here...' style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;font-family:monospace;font-size:12px;"></textarea>
        <button id="av26-import-save" style="margin-top:8px;background:#1e40af;color:#fff;border:none;border-radius:6px;padding:8px 14px;cursor:pointer;">Save Draft Locally</button>
        <div id="av26-import-msg" style="margin-top:8px;font-size:12px;color:#0f766e;"></div>
      </div>

      <!-- TAB 2: Tally Invoice Paste -->
      <div id="av26-pane-tally" class="av26-pane" style="display:none;">
        <p style="font-size:13px;color:#475569;margin-top:0;">Paste invoice text copied from Tally. State code <strong>27</strong> = CGST+SGST (9%+9%); other states = IGST (18%).</p>
        <textarea id="av26-tally-text" rows="5" placeholder="Invoice No: AVPL/26-27/101&#10;Date: 2027-01-02&#10;Customer: Example Pvt Ltd&#10;GSTIN: 27AAACA1234A1Z5&#10;Taxable Value: 100000" style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;font-size:12px;"></textarea>
        <button id="av26-tally-parse" style="margin-top:8px;background:#1e40af;color:#fff;border:none;border-radius:6px;padding:8px 14px;cursor:pointer;">Parse & Save Invoice</button>
        <pre id="av26-tally-out" style="margin-top:10px;background:#f8fafc;border:1px solid #e2e8f0;padding:8px;border-radius:6px;font-size:11px;overflow:auto;display:none;"></pre>
      </div>

      <!-- TAB 3: Expense Photo Compressor -->
      <div id="av26-pane-expense" class="av26-pane" style="display:none;">
        <p style="font-size:13px;color:#475569;margin-top:0;">Capture or pick a bill / UPI screenshot. Auto-compressed to ~50 KB JPG for lightweight browser storage.</p>
        <input type="text" id="av26-exp-so" placeholder="SO No (e.g. 2026/12/001)" style="width:48%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;margin-bottom:8px;">
        <input type="text" id="av26-exp-amt" placeholder="Amount ₹" style="width:48%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;margin-bottom:8px;">
        <input type="file" id="av26-exp-file" accept="image/*" capture="environment" style="display:block;margin-bottom:8px;">
        <div id="av26-exp-preview" style="margin-top:8px;"></div>
      </div>

      <!-- TAB 4: Vendor Quote PDF / JPG -->
      <div id="av26-pane-vendor" class="av26-pane" style="display:none;">
        <p style="font-size:13px;color:#475569;margin-top:0;">Attach a JPG preview directly, or paste a Google Drive link for large PDF vendor quotes.</p>
        <input type="text" id="av26-vq-vendor" placeholder="Vendor Name" style="width:48%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;margin-bottom:8px;">
        <input type="url" id="av26-vq-link" placeholder="Google Drive PDF Link (optional)" style="width:48%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;margin-bottom:8px;">
        <input type="file" id="av26-vq-file" accept=".pdf,image/jpeg,image/png" style="display:block;margin-bottom:8px;">
        <button id="av26-vq-save" style="margin-top:4px;background:#1e40af;color:#fff;border:none;border-radius:6px;padding:8px 14px;cursor:pointer;">Save Vendor Quote</button>
        <div id="av26-vq-msg" style="margin-top:8px;font-size:12px;color:#0f766e;"></div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  btn.onclick = () => { modal.style.display = 'flex'; };
  modal.querySelector('#av26-close').onclick = () => { modal.style.display = 'none'; };

  // Tab switching
  modal.querySelectorAll('.av26-tab').forEach(t => {
    t.onclick = () => {
      modal.querySelectorAll('.av26-tab').forEach(x => { x.style.background = '#f1f5f9'; x.style.color = '#0f172a'; });
      t.style.background = '#1e40af'; t.style.color = '#fff';
      modal.querySelectorAll('.av26-pane').forEach(p => p.style.display = 'none');
      modal.querySelector('#av26-pane-' + t.dataset.tab).style.display = 'block';
    };
  });

  // Web Speech API (en-IN)
  const micBtn = modal.querySelector('#av26-mic');
  const micStatus = modal.querySelector('#av26-mic-status');
  const importArea = modal.querySelector('#av26-import-text');
  micBtn.onclick = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { micStatus.textContent = 'Not supported in this browser; use keyboard mic.'; return; }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    micStatus.textContent = 'Listening...';
    rec.onresult = (e) => {
      const txt = e.results[0][0].transcript;
      importArea.value = (importArea.value ? importArea.value + ' ' : '') + txt;
      micStatus.textContent = 'Captured!';
    };
    rec.onerror = (e) => { micStatus.textContent = 'Mic error: ' + e.error; };
    rec.onend = () => { if (micStatus.textContent === 'Listening...') micStatus.textContent = 'Idle'; };
    rec.start();
  };

  modal.querySelector('#av26-import-save').onclick = () => {
    const s = loadStore();
    s.imports.unshift({ ts: new Date().toISOString(), text: importArea.value.trim() });
    saveStore(s);
    modal.querySelector('#av26-import-msg').textContent = 'Saved locally (' + s.imports.length + ' draft(s)).';
  };

  // Tally Invoice parser
  modal.querySelector('#av26-tally-parse').onclick = () => {
    const raw = modal.querySelector('#av26-tally-text').value;
    const invNo = (raw.match(/Invoice\s*No[:\s-]*([A-Za-z0-9\/-]+)/i) || [])[1] || '';
    const date = (raw.match(/Date[:\s-]*([0-9\/-]+)/i) || [])[1] || new Date().toISOString().slice(0,10);
    const gstin = (raw.match(/\b(\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1})\b/i) || [])[1] || '';
    const taxable = parseFloat(((raw.match(/Taxable\s*Value[:\s₹-]*([0-9,\.]+)/i) || [])[1] || '0').replace(/,/g,''));
    const isMH = gstin.startsWith('27') || !gstin;
    const cgst = isMH ? +(taxable * 0.09).toFixed(2) : 0;
    const sgst = isMH ? +(taxable * 0.09).toFixed(2) : 0;
    const igst = isMH ? 0 : +(taxable * 0.18).toFixed(2);
    const total = +(taxable + cgst + sgst + igst).toFixed(2);
    const rec = { invNo, date, gstin, taxable, cgst, sgst, igst, total };
    const s = loadStore();
    s.tallyInvoices.unshift(rec);
    saveStore(s);
    const out = modal.querySelector('#av26-tally-out');
    out.style.display = 'block';
    out.textContent = JSON.stringify(rec, null, 2);
  };

  // Image compressor helper
  function compressImage(file, maxW, cb) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        cb(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  modal.querySelector('#av26-exp-file').onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    compressImage(file, 720, (dataUrl) => {
      const s = loadStore();
      s.expenses.unshift({
        ts: new Date().toISOString(),
        so: modal.querySelector('#av26-exp-so').value,
        amt: modal.querySelector('#av26-exp-amt').value,
        name: file.name,
        img: dataUrl
      });
      saveStore(s);
      modal.querySelector('#av26-exp-preview').innerHTML = '<div style="font-size:12px;color:#0f766e;margin-bottom:4px;">Compressed & saved!</div><img src="' + dataUrl + '" style="max-width:100%;max-height:180px;border:1px solid #cbd5e1;border-radius:6px;">';
    });
  };

  modal.querySelector('#av26-vq-save').onclick = () => {
    const vendor = modal.querySelector('#av26-vq-vendor').value;
    const link = modal.querySelector('#av26-vq-link').value;
    const file = modal.querySelector('#av26-vq-file').files[0];
    const s = loadStore();
    if (file && file.type.startsWith('image/')) {
      compressImage(file, 720, (dataUrl) => {
        s.vendorQuotes.unshift({ ts: new Date().toISOString(), vendor, link, name: file.name, img: dataUrl });
        saveStore(s);
        modal.querySelector('#av26-vq-msg').textContent = 'Saved vendor quote image + link!';
      });
    } else {
      s.vendorQuotes.unshift({ ts: new Date().toISOString(), vendor, link, name: file ? file.name : '' });
      saveStore(s);
      modal.querySelector('#av26-vq-msg').textContent = 'Saved vendor quote record!';
    }
  };
})();
