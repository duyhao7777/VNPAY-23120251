require('dotenv').config();
const express = require('express');
const { VNPay } = require('vnpay');

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const vnpay = new VNPay({
    tmnCode: process.env.VNP_TMN_CODE,
    secureSecret: process.env.VNP_HASH_SECRET,
    vnpayHost: 'https://sandbox.vnpayment.vn',
    testMode: true,
});

let orders = [];

/* ──────────────────────────────────────────────
   SHARED CSS + LAYOUT
────────────────────────────────────────────── */
const sharedHead = (title) => `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" rel="stylesheet">
  <style>
    :root {
      --brand: #0057e7;
      --brand-dark: #003bb5;
      --accent: #00c6a2;
      --surface: #f0f4ff;
    }
    * { box-sizing: border-box; }
    body { background: var(--surface); font-family: 'Segoe UI', sans-serif; min-height: 100vh; }

    /* ── HEADER ── */
    .site-header {
      background: linear-gradient(135deg, var(--brand) 0%, #1a73e8 60%, var(--accent) 100%);
      padding: 18px 0 16px;
      color: #fff;
    }
    .site-header .logo-text { font-size: 1.4rem; font-weight: 800; letter-spacing: .5px; }
    .site-header .logo-text span { color: #ffe066; }
    .site-header small { opacity: .8; font-size: .78rem; }

    /* ── HERO TABS ── */
    .hero-tabs { background: #fff; border-bottom: 2px solid #e2e8f8; }
    .hero-tabs .nav-link {
      color: #555; font-weight: 600; font-size: .95rem;
      padding: 14px 28px; border: none; border-bottom: 3px solid transparent;
      border-radius: 0; transition: all .2s;
    }
    .hero-tabs .nav-link:hover { color: var(--brand); background: var(--surface); }
    .hero-tabs .nav-link.active { color: var(--brand); border-bottom-color: var(--brand); background: #fff; }
    .hero-tabs .nav-link i { font-size: 1.1rem; }

    /* ── CARDS ── */
    .pay-card {
      background: #fff; border-radius: 20px;
      box-shadow: 0 4px 24px rgba(0,87,231,.10);
      padding: 28px 32px;
    }
    .section-label { font-size: .75rem; font-weight: 700; color: #888; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 10px; }

    /* ── CARRIER GRID ── */
    .carrier-grid { display: flex; flex-wrap: wrap; gap: 10px; }
    .carrier-btn {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 5px; width: 80px; height: 68px; border-radius: 14px;
      border: 2px solid #e2e8f8; background: #f8faff;
      cursor: pointer; transition: all .18s; font-size: .72rem; font-weight: 600; color: #444;
    }
    .carrier-btn:hover { border-color: var(--brand); background: #eef3ff; }
    .carrier-btn.selected { border-color: var(--brand); background: #dce9ff; color: var(--brand); }
    .carrier-btn .carrier-icon { font-size: 1.6rem; line-height: 1; }
    /* Carrier colors */
    .carrier-btn[data-carrier="viettel"].selected { border-color:#e30000; background:#fff0f0; color:#e30000; }
    .carrier-btn[data-carrier="mobifone"].selected { border-color:#0070c0; background:#e8f4ff; color:#0070c0; }
    .carrier-btn[data-carrier="vinaphone"].selected { border-color:#0066b3; background:#e8f2fb; color:#0066b3; }
    .carrier-btn[data-carrier="vietnamobile"].selected { border-color:#009b3a; background:#e6f7ed; color:#009b3a; }
    .carrier-btn[data-carrier="gmobile"].selected { border-color:#f5a623; background:#fff8e8; color:#f5a623; }
    .carrier-btn[data-carrier="reddi"].selected { border-color:#d0021b; background:#fff0f0; color:#d0021b; }

    /* ── DENOM BUTTONS ── */
    .denom-grid { display: flex; flex-wrap: wrap; gap: 10px; }
    .denom-btn {
      padding: 9px 18px; border-radius: 10px; border: 2px solid #e2e8f8;
      background: #f8faff; cursor: pointer; font-weight: 600; font-size: .88rem;
      color: #444; transition: all .18s;
    }
    .denom-btn:hover { border-color: var(--brand); background: #eef3ff; }
    .denom-btn.selected { border-color: var(--brand); background: var(--brand); color: #fff; }

    /* ── SERVICE TYPE CARDS (bills) ── */
    .svc-grid { display: flex; flex-wrap: wrap; gap: 10px; }
    .svc-btn {
      display: flex; align-items: center; gap: 10px; padding: 12px 18px;
      border-radius: 14px; border: 2px solid #e2e8f8; background: #f8faff;
      cursor: pointer; transition: all .18s; font-weight: 600; font-size: .9rem; color: #444;
      min-width: 160px;
    }
    .svc-btn i { font-size: 1.4rem; }
    .svc-btn:hover { border-color: var(--brand); background: #eef3ff; }
    .svc-btn.selected { border-color: var(--brand); background: #dce9ff; color: var(--brand); }

    /* ── PHONE INPUT ── */
    .phone-input-wrap { position: relative; }
    .phone-input-wrap .flag { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 1.1rem; pointer-events: none; }
    .phone-input-wrap input { padding-left: 40px; }

    /* ── PAY BUTTON ── */
    .btn-pay {
      background: linear-gradient(90deg, var(--brand) 0%, #1a73e8 100%);
      color: #fff; font-weight: 700; font-size: 1rem; border: none;
      border-radius: 12px; padding: 13px 0; width: 100%;
      box-shadow: 0 4px 14px rgba(0,87,231,.35);
      transition: opacity .18s, transform .12s;
    }
    .btn-pay:hover { opacity: .92; transform: translateY(-1px); color: #fff; }
    .btn-pay:active { transform: translateY(0); }

    /* ── ORDER TABLE ── */
    .orders-section { background: #fff; border-radius: 20px; box-shadow: 0 4px 24px rgba(0,87,231,.08); overflow: hidden; }
    .orders-section .table { margin: 0; font-size: .9rem; }
    .orders-section .table thead th { background: #f0f4ff; font-weight: 700; color: #555; font-size: .78rem; letter-spacing: .5px; text-transform: uppercase; border: none; padding: 14px 16px; }
    .orders-section .table td { vertical-align: middle; border-color: #f0f4ff; padding: 12px 16px; }
    .orders-section .table tbody tr:hover { background: #f8faff; }

    .badge-status { padding: 5px 12px; border-radius: 20px; font-size: .78rem; font-weight: 700; }
    .badge-success { background: #d1fae5; color: #065f46; }
    .badge-pending { background: #fef9c3; color: #854d0e; }
    .badge-fail    { background: #fee2e2; color: #991b1b; }

    .type-chip { padding: 3px 10px; border-radius: 20px; font-size: .75rem; font-weight: 600; }
    .chip-topup  { background: #e0f2fe; color: #0369a1; }
    .chip-bill   { background: #f3e8ff; color: #6b21a8; }

    /* ── SUMMARY BOX ── */
    .summary-box { background: #f0f4ff; border-radius: 14px; padding: 16px 20px; }
    .summary-box .row-item { display: flex; justify-content: space-between; padding: 5px 0; font-size: .9rem; border-bottom: 1px solid #dbe4f8; }
    .summary-box .row-item:last-child { border: none; font-weight: 700; font-size: 1rem; color: var(--brand); }

    /* ── RESPONSIVE ── */
    @media(max-width:576px) {
      .pay-card { padding: 20px 16px; }
      .carrier-btn { width: 70px; height: 60px; }
    }
  </style>
</head>
<body>
`;

const header = `
  <header class="site-header">
    <div class="container d-flex align-items-center justify-content-between">
      <div>
        <div class="logo-text"><i class="bi bi-lightning-charge-fill me-1"></i>Pay<span>VN</span></div>
        <small>Cổng thanh toán tích hợp VNPAY</small>
      </div>
      <div class="d-flex align-items-center gap-2">
        <span class="badge bg-white text-primary fw-semibold" style="font-size:.75rem">
          <i class="bi bi-shield-check me-1"></i>Bảo mật SSL
        </span>
        <span class="badge bg-white text-success fw-semibold" style="font-size:.75rem">
          <i class="bi bi-bank me-1"></i>VNPAY
        </span>
      </div>
    </div>
  </header>
`;

/* ──────────────────────────────────────────────
   HOMEPAGE
────────────────────────────────────────────── */
app.get('/', (req, res) => {
    const tab = req.query.tab || 'topup'; // 'topup' | 'bill'

    const tableRows = orders.map(o => `
        <tr>
          <td><code class="text-primary fw-semibold">${o.id}</code></td>
          <td><span class="type-chip ${o.type === 'topup' ? 'chip-topup' : 'chip-bill'}">${o.type === 'topup' ? '📱 Nạp tiền' : '🧾 Hóa đơn'}</span></td>
          <td>${o.description || o.info}</td>
          <td class="fw-semibold text-dark">${o.amount.toLocaleString()} đ</td>
          <td>${o.date}</td>
          <td>
            <span class="badge-status ${o.status === 'Thành công' ? 'badge-success' : o.status === 'Chờ thanh toán' ? 'badge-pending' : 'badge-fail'}">
              ${o.status === 'Thành công' ? '✓ ' : o.status === 'Chờ thanh toán' ? '⏳ ' : '✗ '}${o.status}
            </span>
          </td>
        </tr>`).join('');

    res.send(`${sharedHead('PayVN – Cổng Thanh Toán')}
${header}

<!-- TABS -->
<div class="hero-tabs sticky-top" style="top:0;z-index:100;">
  <div class="container">
    <ul class="nav">
      <li class="nav-item">
        <a class="nav-link ${tab === 'topup' ? 'active' : ''}" href="/?tab=topup">
          <i class="bi bi-phone me-2"></i>Nạp tiền điện thoại
        </a>
      </li>
      <li class="nav-item">
        <a class="nav-link ${tab === 'bill' ? 'active' : ''}" href="/?tab=bill">
          <i class="bi bi-receipt me-2"></i>Thanh toán hóa đơn
        </a>
      </li>
    </ul>
  </div>
</div>

<div class="container py-4">
  <div class="row g-4">

    <!-- ── LEFT: FORM ── -->
    <div class="col-lg-6">
      ${tab === 'topup' ? topupForm() : billForm()}
    </div>

    <!-- ── RIGHT: INFO / PROMO ── -->
    <div class="col-lg-6">
      <div class="pay-card h-100">
        <p class="section-label">Tại sao chọn PayVN?</p>
        <div class="d-flex flex-column gap-3">
          ${featureItem('bi-lightning-charge-fill text-warning', 'Xử lý tức thì', 'Nạp tiền & thanh toán được xử lý trong vòng 30 giây.')}
          ${featureItem('bi-shield-lock-fill text-success', 'Bảo mật tuyệt đối', 'Mã hóa SSL 256-bit & xác minh chữ ký VNPAY.')}
          ${featureItem('bi-bank2 text-primary', 'Hỗ trợ đa ngân hàng', 'Hơn 40 ngân hàng nội địa, ví điện tử và thẻ quốc tế.')}
          ${featureItem('bi-clock-history text-info', 'Lịch sử rõ ràng', 'Tra cứu toàn bộ giao dịch mọi lúc, mọi nơi.')}
        </div>
        <hr class="my-4">
        <p class="section-label">Phương thức thanh toán</p>
        <div class="d-flex flex-wrap gap-2">
          ${['Vietcombank','Techcombank','BIDV','MB Bank','Agribank','VPBank','Momo','ZaloPay'].map(b =>
            `<span class="badge bg-light text-dark border fw-semibold" style="font-size:.78rem">${b}</span>`
          ).join('')}
          <span class="badge bg-light text-muted border">+35 ngân hàng</span>
        </div>
      </div>
    </div>
  </div>

  <!-- ── ORDER LIST ── -->
  <div class="mt-5 orders-section">
    <div class="d-flex align-items-center justify-content-between p-3 border-bottom">
      <h6 class="mb-0 fw-bold"><i class="bi bi-list-ul me-2 text-primary"></i>Lịch sử giao dịch</h6>
      <span class="badge bg-primary rounded-pill">${orders.length} giao dịch</span>
    </div>
    ${orders.length ? `
    <div class="table-responsive">
      <table class="table table-hover">
        <thead>
          <tr>
            <th>Mã GD</th><th>Loại</th><th>Mô tả</th><th>Số tiền</th><th>Thời gian</th><th>Trạng thái</th>
          </tr>
        </thead>
        <tbody>${tableRows}</tbody>
      </table>
    </div>` : `
    <div class="text-center py-5 text-muted">
      <i class="bi bi-inbox display-4 d-block mb-2"></i>Chưa có giao dịch nào
    </div>`}
  </div>
</div>

<footer class="text-center py-4 mt-3 text-muted" style="font-size:.8rem;">
  © 2025 PayVN – Tích hợp VNPAY Sandbox · Môi trường kiểm thử
</footer>

<script>
// ── Carrier selector
document.querySelectorAll('.carrier-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    btn.closest('.carrier-grid').querySelectorAll('.carrier-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    document.getElementById('carrierInput').value = btn.dataset.carrier;
    // auto-set carrier name
    const nameMap = {viettel:'Viettel',mobifone:'Mobifone',vinaphone:'Vinaphone',vietnamobile:'Vietnamobile',gmobile:'Gmobile',reddi:'Reddi'};
    document.getElementById('carrierNameInput').value = nameMap[btn.dataset.carrier] || btn.dataset.carrier;
    updateSummary();
  });
});

// ── Denomination selector
document.querySelectorAll('.denom-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    btn.closest('.denom-grid').querySelectorAll('.denom-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    const amtInput = document.getElementById('amountInput');
    if (amtInput) { amtInput.value = btn.dataset.amount; }
    updateSummary();
  });
});

// ── Service selector (bills)
document.querySelectorAll('.svc-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    btn.closest('.svc-grid').querySelectorAll('.svc-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    document.getElementById('svcInput').value = btn.dataset.svc;
    document.getElementById('svcLabelInput').value = btn.dataset.label;
    updateSummary();
  });
});

// ── Live summary update
function formatVND(n) {
  return parseInt(n || 0).toLocaleString('vi-VN') + ' đ';
}
function updateSummary() {
  // topup
  const carrier = document.getElementById('carrierNameInput');
  const phone   = document.getElementById('phoneInput');
  const amount  = document.getElementById('amountInput');
  const sLabel  = document.getElementById('svcLabelInput');
  const sCode   = document.getElementById('svcInput');
  const billAmt = document.getElementById('billAmountInput');
  const billAcc = document.getElementById('billAccountInput');

  if (carrier && phone && amount) {
    const s = document.getElementById('sum-carrier'); if(s) s.textContent = carrier.value || '–';
    const p = document.getElementById('sum-phone');   if(p) p.textContent = phone.value || '–';
    const a = document.getElementById('sum-amount');  if(a) a.textContent = formatVND(amount.value);
  }
  if (sLabel && billAmt) {
    const st = document.getElementById('sum-svc');   if(st) st.textContent = sLabel.value || '–';
    const sa = document.getElementById('sum-bill-account'); if(sa) sa.textContent = billAcc ? billAcc.value : '–';
    const am = document.getElementById('sum-bill-amount');  if(am) am.textContent = formatVND(billAmt ? billAmt.value : 0);
  }
}
document.querySelectorAll('input').forEach(i => i.addEventListener('input', updateSummary));
updateSummary();
</script>
</body></html>`);
});

/* ──────────────────────────────────────────────
   TOPUP FORM HTML
────────────────────────────────────────────── */
function topupForm() {
    const carriers = [
        { id: 'viettel',      icon: '🔴', label: 'Viettel' },
        { id: 'mobifone',     icon: '🔵', label: 'Mobifone' },
        { id: 'vinaphone',    icon: '🟦', label: 'Vinaphone' },
        { id: 'vietnamobile', icon: '🟢', label: 'Vietnamobile' },
        { id: 'gmobile',      icon: '🟡', label: 'Gmobile' },
        { id: 'reddi',        icon: '🔴', label: 'Reddi' },
    ];
    const denoms = [10000, 20000, 30000, 50000, 100000, 200000, 300000, 500000];

    return `
    <div class="pay-card">
      <h5 class="fw-bold mb-1"><i class="bi bi-phone-fill text-primary me-2"></i>Nạp tiền điện thoại</h5>
      <p class="text-muted mb-4" style="font-size:.88rem">Nạp cước, 4G/5G cho tất cả nhà mạng Việt Nam</p>

      <form action="/payment" method="POST" id="topupForm">
        <input type="hidden" name="orderType" value="topup">
        <input type="hidden" name="carrier"   id="carrierInput"     value="viettel">
        <input type="hidden" name="carrierName" id="carrierNameInput" value="Viettel">

        <!-- Chọn nhà mạng -->
        <p class="section-label">Chọn nhà mạng</p>
        <div class="carrier-grid mb-4">
          ${carriers.map((c, i) => `
          <div class="carrier-btn ${i === 0 ? 'selected' : ''}" data-carrier="${c.id}" tabindex="0">
            <span class="carrier-icon">${c.icon}</span>
            <span>${c.label}</span>
          </div>`).join('')}
        </div>

        <!-- Số điện thoại -->
        <p class="section-label">Số điện thoại</p>
        <div class="phone-input-wrap mb-4">
          <span class="flag">🇻🇳</span>
          <input type="tel" name="phone" id="phoneInput" class="form-control form-control-lg"
            placeholder="0912 345 678" pattern="^(0[35789][0-9]{8})$" required
            style="border-radius:12px; border:2px solid #e2e8f8; font-size:1rem">
        </div>

        <!-- Mệnh giá -->
        <p class="section-label">Chọn mệnh giá</p>
        <div class="denom-grid mb-4">
          ${denoms.map((d, i) => `
          <button type="button" class="denom-btn ${i === 2 ? 'selected' : ''}" data-amount="${d}">
            ${(d/1000).toLocaleString()}K
          </button>`).join('')}
        </div>
        <input type="hidden" name="amount" id="amountInput" value="30000">

        <!-- Nội dung -->
        <p class="section-label">Nội dung ghi chú <span class="text-muted fw-normal">(tuỳ chọn)</span></p>
        <input type="text" name="orderInfo" class="form-control mb-4"
          value="Nap tien dien thoai" placeholder="Ghi chú giao dịch"
          style="border-radius:12px; border:2px solid #e2e8f8;">

        <!-- Summary -->
        <div class="summary-box mb-4">
          <div class="row-item"><span class="text-muted">Nhà mạng</span><span id="sum-carrier">Viettel</span></div>
          <div class="row-item"><span class="text-muted">Số điện thoại</span><span id="sum-phone">–</span></div>
          <div class="row-item"><span class="text-muted">Tổng tiền</span><span id="sum-amount">30.000 đ</span></div>
        </div>

        <button class="btn-pay btn" type="submit">
          <i class="bi bi-credit-card-2-front me-2"></i>Thanh toán qua VNPAY
        </button>
      </form>
    </div>`;
}

/* ──────────────────────────────────────────────
   BILL FORM HTML
────────────────────────────────────────────── */
function billForm() {
    const services = [
        { svc: 'electric',  icon: 'bi-lightning-charge-fill', label: 'Điện (EVN)', color: '#f59e0b' },
        { svc: 'water',     icon: 'bi-droplet-fill',          label: 'Nước',       color: '#3b82f6' },
        { svc: 'internet',  icon: 'bi-wifi',                  label: 'Internet',   color: '#8b5cf6' },
        { svc: 'tv',        icon: 'bi-tv-fill',               label: 'Truyền hình',color: '#ec4899' },
        { svc: 'insurance', icon: 'bi-shield-fill-check',     label: 'Bảo hiểm',  color: '#10b981' },
        { svc: 'finance',   icon: 'bi-bank2',                 label: 'Vay tài chính', color: '#0057e7' },
    ];
    const billTypes = [
        { val: 'postpaid', label: 'Trả sau' },
        { val: 'prepaid',  label: 'Trả trước' },
        { val: 'onetime',  label: 'Một lần' },
    ];

    return `
    <div class="pay-card">
      <h5 class="fw-bold mb-1"><i class="bi bi-receipt text-purple me-2" style="color:#8b5cf6"></i>Thanh toán hóa đơn</h5>
      <p class="text-muted mb-4" style="font-size:.88rem">Điện, nước, internet, truyền hình, bảo hiểm…</p>

      <form action="/payment" method="POST" id="billForm">
        <input type="hidden" name="orderType" value="billpayment">
        <input type="hidden" name="svcCode"   id="svcInput"      value="electric">
        <input type="hidden" name="svcLabel"  id="svcLabelInput" value="Điện (EVN)">

        <!-- Loại dịch vụ -->
        <p class="section-label">Loại dịch vụ</p>
        <div class="svc-grid mb-4">
          ${services.map((s, i) => `
          <div class="svc-btn ${i === 0 ? 'selected' : ''}" data-svc="${s.svc}" data-label="${s.label}" tabindex="0">
            <i class="bi ${s.icon}" style="color:${s.color}"></i>${s.label}
          </div>`).join('')}
        </div>

        <!-- Loại hóa đơn -->
        <p class="section-label">Hình thức</p>
        <div class="d-flex gap-2 mb-4">
          ${billTypes.map((b, i) => `
          <div class="form-check">
            <input class="form-check-input" type="radio" name="billType" value="${b.val}" id="bt${i}" ${i === 0 ? 'checked' : ''}>
            <label class="form-check-label fw-semibold" for="bt${i}" style="font-size:.9rem">${b.label}</label>
          </div>`).join('')}
        </div>

        <!-- Mã khách hàng / số tài khoản -->
        <p class="section-label">Mã khách hàng / Số hợp đồng</p>
        <input type="text" name="billAccount" id="billAccountInput" class="form-control mb-4"
          placeholder="VD: PE1234567890" required
          style="border-radius:12px; border:2px solid #e2e8f8; font-size:1rem">

        <!-- Số tiền -->
        <p class="section-label">Số tiền (VND)</p>
        <div class="input-group mb-4">
          <input type="number" name="amount" id="billAmountInput" class="form-control form-control-lg"
            placeholder="0" min="10000" required
            style="border-radius:12px 0 0 12px; border:2px solid #e2e8f8; font-size:1rem">
          <span class="input-group-text fw-bold" style="border-radius:0 12px 12px 0;border:2px solid #e2e8f8;border-left:none">đ</span>
        </div>

        <!-- Nội dung -->
        <p class="section-label">Nội dung</p>
        <input type="text" name="orderInfo" class="form-control mb-4"
          value="Thanh toan hoa don" placeholder="Ghi chú"
          style="border-radius:12px; border:2px solid #e2e8f8;">

        <!-- Summary -->
        <div class="summary-box mb-4">
          <div class="row-item"><span class="text-muted">Dịch vụ</span><span id="sum-svc">Điện (EVN)</span></div>
          <div class="row-item"><span class="text-muted">Mã tài khoản</span><span id="sum-bill-account">–</span></div>
          <div class="row-item"><span class="text-muted">Tổng tiền</span><span id="sum-bill-amount">0 đ</span></div>
        </div>

        <button class="btn-pay btn" type="submit">
          <i class="bi bi-credit-card-2-front me-2"></i>Thanh toán qua VNPAY
        </button>
      </form>
    </div>`;
}

/* ──────────────────────────────────────────────
   HELPER
────────────────────────────────────────────── */
function featureItem(iconClass, title, desc) {
    return `
    <div class="d-flex align-items-start gap-3">
      <div style="background:#f0f4ff;border-radius:12px;padding:10px;flex-shrink:0">
        <i class="bi ${iconClass} fs-5"></i>
      </div>
      <div>
        <div class="fw-semibold" style="font-size:.95rem">${title}</div>
        <div class="text-muted" style="font-size:.82rem">${desc}</div>
      </div>
    </div>`;
}

/* ──────────────────────────────────────────────
   POST /payment  →  build VNPAY URL
────────────────────────────────────────────── */
app.post('/payment', (req, res) => {
    const { amount, orderInfo, orderType, carrier, carrierName, phone, svcCode, svcLabel, billAccount, billType } = req.body;
    const orderId = 'DH' + Date.now();
    const date = new Date();

    let description = orderInfo;
    if (orderType === 'topup') {
        description = `Nạp ${parseInt(amount).toLocaleString()}đ – ${carrierName} – ${phone || 'N/A'}`;
    } else if (orderType === 'billpayment') {
        description = `HĐ ${svcLabel} – Mã: ${billAccount || 'N/A'} (${billType || 'trả sau'})`;
    }

    orders.unshift({
        id: orderId,
        type: orderType === 'topup' ? 'topup' : 'bill',
        amount: parseInt(amount),
        info: orderInfo,
        description,
        date: date.toLocaleString('vi-VN'),
        status: 'Chờ thanh toán',
    });

    const paymentUrl = vnpay.buildPaymentUrl({
        vnp_Amount: parseInt(amount),
        vnp_IpAddr: req.ip || '127.0.0.1',
        vnp_OrderInfo: description.substring(0, 255),
        vnp_OrderType: orderType || 'other',
        vnp_ReturnUrl: process.env.VNP_RETURN_URL,
        vnp_TxnRef: orderId,
    });

    res.redirect(paymentUrl);
});

/* ──────────────────────────────────────────────
   GET /vnpay-return  →  result page
────────────────────────────────────────────── */
app.get('/vnpay-return', (req, res) => {
    const verify  = vnpay.verifyReturnUrl(req.query);
    const orderId = req.query.vnp_TxnRef;
    const order   = orders.find(o => o.id === orderId);

    if (order) {
        order.status = verify.isSuccess ? 'Thành công' : 'Thất bại/Hủy';
    }

    const ok = verify.isSuccess;
    const displayAmount = (parseInt(req.query.vnp_Amount || 0) / 100).toLocaleString('vi-VN');

    res.send(`${sharedHead('Kết quả thanh toán – PayVN')}
${header}
<div class="container d-flex justify-content-center align-items-center py-5">
  <div style="max-width:520px;width:100%">
    <div class="pay-card text-center">
      <!-- Icon -->
      <div class="mb-3" style="
        width:72px;height:72px;border-radius:50%;
        background:${ok ? '#d1fae5' : '#fee2e2'};
        display:flex;align-items:center;justify-content:center;
        margin:0 auto;font-size:2rem">
        ${ok ? '✓' : '✗'}
      </div>
      <h4 class="fw-bold ${ok ? 'text-success' : 'text-danger'} mb-1">
        ${ok ? 'Thanh toán thành công!' : 'Giao dịch thất bại'}
      </h4>
      <p class="text-muted mb-4" style="font-size:.88rem">
        ${ok ? 'Giao dịch của bạn đã được xử lý thành công.' : 'Giao dịch không thành công hoặc đã bị huỷ.'}
      </p>

      <div class="summary-box text-start mb-4">
        <div class="row-item"><span class="text-muted">Mã đơn hàng</span><code class="text-primary fw-bold">${orderId}</code></div>
        <div class="row-item"><span class="text-muted">Mã GD VNPAY</span><span>${req.query.vnp_TransactionNo || '–'}</span></div>
        <div class="row-item"><span class="text-muted">Ngân hàng</span><span>${req.query.vnp_BankCode || '–'}</span></div>
        <div class="row-item"><span class="text-muted">Phương thức</span><span>${req.query.vnp_CardType || '–'}</span></div>
        <div class="row-item"><span class="text-muted">Thời gian</span><span>${req.query.vnp_PayDate ? formatVNPDate(req.query.vnp_PayDate) : '–'}</span></div>
        <div class="row-item"><span>Số tiền</span><span class="${ok ? 'text-success' : ''} fw-bold">${displayAmount} đ</span></div>
      </div>

      <div class="d-grid gap-2">
        <a href="/" class="btn-pay btn"><i class="bi bi-house me-2"></i>Về trang chủ</a>
        ${!ok ? `<a href="javascript:history.back()" class="btn btn-outline-primary" style="border-radius:12px">Thử lại</a>` : ''}
      </div>
    </div>
  </div>
</div>
</body></html>`);
});

function formatVNPDate(s) {
    // yyyyMMddHHmmss
    if (!s || s.length < 14) return s;
    return `${s.slice(6,8)}/${s.slice(4,6)}/${s.slice(0,4)} ${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}`;
}

app.listen(process.env.PORT || 3000, () => {
    console.log(`✅ PayVN đang chạy tại: http://localhost:${process.env.PORT || 3000}`);
});