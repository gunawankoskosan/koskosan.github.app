/**
 * APP.JS
 * Logika utama aplikasi Kos Gunawan
 * - Manajemen tab navigasi
 * - CRUD kamar, pemasukan, pengeluaran
 * - Kalkulasi listrik (Rp 2.000/kWh)
 * - Laporan bulanan & keseluruhan
 */

const TARIF_LISTRIK = 2000; // Rp per kWh
const TOTAL_KAMAR   = 13;


// State aplikasi
let allKamar       = [];
let allPemasukan   = [];
let allPengeluaran = [];
let selectedKamar  = null; // kamar yang sedang dibuka modal

// ============================================================
// INIT
// ============================================================

window.addEventListener('load', async () => {
  // Cek autentikasi
  const loggedin = sessionStorage.getItem('kos_loggedin');
  const nama     = sessionStorage.getItem('kos_nama') || 'Admin';

  if (loggedin !== 'true') {
    window.location.href = 'index.html';
    return;
  }

  document.getElementById('userEmail').textContent = nama;

  // Tampilkan tanggal di dashboard
  const now = new Date();
  document.getElementById('dashDate').textContent = now.toLocaleDateString('id-ID', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  // Set tanggal default pada semua input tanggal
  const todayStr = now.toISOString().split('T')[0];
  document.querySelectorAll('input[type="date"]').forEach(el => {
    el.value = todayStr;
  });

  // Set bulan default pada filter laporan
  const monthStr = now.toISOString().substring(0, 7);
  document.getElementById('filterLaporan').value = monthStr;

  // Isi opsi kamar pada select pemasukan
  populateKamarSelect();

  // Isi opsi bulan filter
  populateMonthFilters();

  
  // Load semua data
  await loadAllData();
  hideLoading();

  // Setup event listeners
  setupNavigation();
  setupKamarEvents();
  setupKeuanganEvents();
  setupLaporanEvents();
  setupModalEvents();
  setupLogout();
});

// ============================================================
// LOAD DATA
// ============================================================

async function loadAllData() {
  showLoading('Memuat data...');
  try {
    [allKamar, allPemasukan, allPengeluaran] = await Promise.all([
      getAllKamar(),
      getAllPemasukan(),
      getAllPengeluaran(),
    ]);
    renderDashboard();
    renderKamarCards();
    renderPemasukan();
    renderPengeluaran();
  } catch (e) {
    console.error('Error loading data:', e);
    showToast('❌ Gagal memuat data. Cek koneksi internet.');
  }
  hideLoading();
}

// ============================================================
// NAVIGATION
// ============================================================

function setupNavigation() {
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${tab}`)?.classList.add('active');
    });
  });
}

// ============================================================
// DASHBOARD
// ============================================================

function renderDashboard() {
  const terisi = allKamar.filter(k => k.status === 'terisi').length;
  const kosong  = TOTAL_KAMAR - terisi;

  document.getElementById('statTerisi').textContent = terisi;
  document.getElementById('statKosong').textContent  = kosong;

  // Pemasukan & pengeluaran bulan ini
  const now   = new Date();
  const bulan = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const pemasukanBulanIni = allPemasukan
    .filter(p => p.tanggal && p.tanggal.startsWith(bulan))
    .reduce((s, p) => s + parseFloat(p.jumlah || 0), 0);

  const pengeluaranBulanIni = allPengeluaran
    .filter(p => p.tanggal && p.tanggal.startsWith(bulan))
    .reduce((s, p) => s + parseFloat(p.jumlah || 0), 0);

  document.getElementById('statPemasukan').textContent  = formatRupiah(pemasukanBulanIni);
  document.getElementById('statPengeluaran').textContent = formatRupiah(pengeluaranBulanIni);

  // Room grid
  const grid = document.getElementById('dashRoomGrid');
  grid.innerHTML = '';
  for (let i = 1; i <= TOTAL_KAMAR; i++) {
    const kamar = allKamar.find(k => parseInt(k.no_kamar) === i);
    const status = kamar?.status || 'kosong';
    const div = document.createElement('div');
    div.className = `room-dot ${status}`;
    div.innerHTML = `<span class="room-dot-num">${i}</span><span>${status === 'terisi' ? '🧑' : '🏠'}</span>`;
    div.addEventListener('click', () => openKamarModal(kamar || { no_kamar: String(i), status: 'kosong', _isNew: true }));
    grid.appendChild(div);
  }

  // Recent transactions (last 5)
  const allTrx = [
    ...allPemasukan.map(p => ({ ...p, type: 'in' })),
    ...allPengeluaran.map(p => ({ ...p, type: 'out' })),
  ].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '')).slice(0, 5);

  const listEl = document.getElementById('recentTransactions');
  if (allTrx.length === 0) {
    listEl.innerHTML = '<p class="trx-empty">Belum ada transaksi</p>';
  } else {
    listEl.innerHTML = allTrx.map(t => trxItemHTML(t)).join('');
  }
}

// ============================================================
// KAMAR
// ============================================================

function renderKamarCards() {
  const container = document.getElementById('roomCards');
  container.innerHTML = '';

  for (let i = 1; i <= TOTAL_KAMAR; i++) {
    const k = allKamar.find(k => parseInt(k.no_kamar) === i) || {
      no_kamar: String(i), status: 'kosong', _isNew: true
    };
    const div = document.createElement('div');
    div.className = `room-card ${k.status || 'kosong'}`;
    const pemakaian = Math.max(0, parseFloat(k.meter_baru || 0) - parseFloat(k.meter_lama || 0));
    const tagihanListrik = pemakaian * TARIF_LISTRIK;

    div.innerHTML = `
      <div class="room-card-num">${i}</div>
      <div class="room-card-info">
        <div class="room-card-name">Kamar ${i}</div>
        <div class="room-card-sub">
          ${k.status === 'terisi'
            ? `${k.nama_penghuni || 'Penghuni'} · ${formatRupiah(parseFloat(k.harga_sewa || 0))}/bln`
            : 'Tidak ada penghuni'}
        </div>
        <div class="room-card-sub">
          ⚡ ${pemakaian} kWh → ${formatRupiah(tagihanListrik)}
          ${k.tgl_input ? ' · ' + formatTanggal(k.tgl_input) : ''}
        </div>
      </div>
      <div class="room-card-badge ${k.status || 'kosong'}">
        ${k.status === 'terisi' ? '🧑 Terisi' : '🏠 Kosong'}
      </div>
    `;
    div.addEventListener('click', () => openKamarModal(k));
    container.appendChild(div);
  }
}

function setupKamarEvents() {
  document.getElementById('btnTambahListrik').addEventListener('click', openListrikModal);
}

// ============================================================
// MODAL KAMAR
// ============================================================

function setupModalEvents() {
  document.getElementById('modalClose').addEventListener('click', closeKamarModal);
  document.getElementById('modalOverlay').addEventListener('click', closeKamarModal);

  document.getElementById('modalListrikClose').addEventListener('click', closeListrikModal);
  document.getElementById('modalListrikOverlay').addEventListener('click', closeListrikModal);

  // Toggle status terisi/kosong
  document.getElementById('btnTerisi').addEventListener('click', () => setKamarStatus('terisi'));
  document.getElementById('btnKosong').addEventListener('click', () => setKamarStatus('kosong'));

  // Hitung listrik realtime
  document.getElementById('meterListrikBaru').addEventListener('input', hitungListrik);

  // Simpan data kamar
  document.getElementById('btnSimpanKamar').addEventListener('click', simpanDataKamar);

  // Simpan listrik massal
  document.getElementById('btnSimpanListrikMassal').addEventListener('click', simpanListrikMassal);
}

function openKamarModal(kamar) {
  selectedKamar = kamar;
  document.getElementById('modalKamarTitle').textContent = `Kamar ${kamar.no_kamar}`;

  // Isi form
  setKamarStatus(kamar.status || 'kosong');
  document.getElementById('namaPenghuni').value    = kamar.nama_penghuni || '';
  document.getElementById('hpPenghuni').value      = kamar.hp_penghuni   || '';
  document.getElementById('tglMasuk').value        = kamar.tgl_masuk      || '';
  document.getElementById('hargaSewa').value       = kamar.harga_sewa     || '';
  document.getElementById('meterListrikLama').value = kamar.meter_baru    || '0'; // meter lama = meter baru terakhir
  document.getElementById('meterListrikBaru').value = '';
  document.getElementById('catatanKamar').value    = kamar.catatan        || '';
  document.getElementById('tglInputKamar').value   = new Date().toISOString().split('T')[0];

  hitungListrik();
  document.getElementById('modalKamar').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeKamarModal() {
  document.getElementById('modalKamar').classList.add('hidden');
  document.body.style.overflow = '';
  selectedKamar = null;
}

function setKamarStatus(status) {
  document.getElementById('btnTerisi').classList.toggle('active', status === 'terisi');
  document.getElementById('btnKosong').classList.toggle('active', status === 'kosong');
  document.getElementById('penghuniForm').style.display = status === 'terisi' ? 'block' : 'none';
}

function hitungListrik() {
  const lama   = parseFloat(document.getElementById('meterListrikLama').value) || 0;
  const baru   = parseFloat(document.getElementById('meterListrikBaru').value) || 0;
  const pakai  = Math.max(0, baru - lama);
  const tagihan = pakai * TARIF_LISTRIK;

  document.getElementById('pakai').textContent   = pakai;
  document.getElementById('tagihan').textContent  = formatRupiah(tagihan);
}

async function simpanDataKamar() {
  if (!selectedKamar) return;

  const status = document.getElementById('btnTerisi').classList.contains('active') ? 'terisi' : 'kosong';
  const meterLama = parseFloat(document.getElementById('meterListrikLama').value) || 0;
  const meterBaru = parseFloat(document.getElementById('meterListrikBaru').value) || meterLama;
  const hargaSewa = parseFloat(document.getElementById('hargaSewa').value) || 0;

  const kamarData = {
    ...selectedKamar,
    status,
    nama_penghuni: document.getElementById('namaPenghuni').value.trim(),
    hp_penghuni:   document.getElementById('hpPenghuni').value.trim(),
    tgl_masuk:     document.getElementById('tglMasuk').value,
    harga_sewa:    String(hargaSewa),
    meter_lama:    String(meterLama),
    meter_baru:    String(meterBaru),
    tgl_input:     document.getElementById('tglInputKamar').value,
    catatan:       document.getElementById('catatanKamar').value.trim(),
  };

  showLoading();
  const ok = await saveKamar(kamarData);

  if (ok) {
    // Jika ada pemakaian listrik, otomatis catat sebagai pemasukan
    const pakai = Math.max(0, meterBaru - meterLama);
    if (pakai > 0 && status === 'terisi') {
      const tagihan = pakai * TARIF_LISTRIK;
      await addPemasukan({
        tanggal: kamarData.tgl_input,
        kamar: `Kamar ${kamarData.no_kamar}`,
        keterangan: `Tagihan Listrik ${pakai} kWh`,
        jumlah: String(tagihan),
      });
    }

    await loadAllData();
    closeKamarModal();
    showToast('✅ Data kamar berhasil disimpan!');
  } else {
    showToast('❌ Gagal menyimpan. Coba lagi.');
  }
  hideLoading();
}

// ============================================================
// MODAL LISTRIK MASSAL
// ============================================================

function openListrikModal() {
  const list = document.getElementById('listrikMassalList');
  list.innerHTML = '';
  document.getElementById('tglListrikMassal').value = new Date().toISOString().split('T')[0];

  for (let i = 1; i <= TOTAL_KAMAR; i++) {
    const k = allKamar.find(k => parseInt(k.no_kamar) === i);
    const meterLama = parseFloat(k?.meter_baru || 0);
    const div = document.createElement('div');
    div.className = 'listrik-massal-item';
    div.innerHTML = `
      <div class="listrik-massal-header">
        🛏️ Kamar ${i}
        ${k?.status === 'terisi' ? ` · <span style="color:#2A6496;font-size:.8rem">${k.nama_penghuni || 'Penghuni'}</span>` : ''}
      </div>
      <div class="listrik-row">
        <span class="listrik-mini-label">Meter Lama</span>
        <input type="number" class="form-input" value="${meterLama}" readonly style="background:#f0f0f0;max-width:90px" />
        <span class="listrik-mini-label">Meter Baru</span>
        <input type="number" class="form-input" placeholder="0"
          data-kamar="${i}"
          data-lama="${meterLama}"
          oninput="updateMassalCalc(this)"
          style="max-width:90px" />
      </div>
      <div class="listrik-calc" id="massalCalc-${i}">
        Pemakaian: <strong>0</strong> kWh = <strong>Rp 0</strong>
      </div>
    `;
    list.appendChild(div);
  }

  document.getElementById('modalListrik').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function updateMassalCalc(input) {
  const no    = input.dataset.kamar;
  const lama  = parseFloat(input.dataset.lama) || 0;
  const baru  = parseFloat(input.value) || 0;
  const pakai = Math.max(0, baru - lama);
  const tagihan = pakai * TARIF_LISTRIK;
  const calcEl = document.getElementById(`massalCalc-${no}`);
  if (calcEl) {
    calcEl.innerHTML = `Pemakaian: <strong>${pakai}</strong> kWh = <strong>${formatRupiah(tagihan)}</strong>`;
  }
}

function closeListrikModal() {
  document.getElementById('modalListrik').classList.add('hidden');
  document.body.style.overflow = '';
}

async function simpanListrikMassal() {
  const tgl = document.getElementById('tglListrikMassal').value;
  if (!tgl) { showToast('⚠️ Pilih tanggal terlebih dahulu'); return; }

  const inputs = document.querySelectorAll('#listrikMassalList input[data-kamar]');
  const updates = [];

  inputs.forEach(input => {
    const noKamar = input.dataset.kamar;
    const lama    = parseFloat(input.dataset.lama) || 0;
    const baru    = parseFloat(input.value);
    if (!isNaN(baru) && baru > lama) {
      updates.push({ noKamar, lama, baru, pakai: baru - lama });
    }
  });

  if (updates.length === 0) {
    showToast('⚠️ Tidak ada data listrik yang diubah.');
    return;
  }

  showLoading();

  for (const u of updates) {
    const kamar = allKamar.find(k => parseInt(k.no_kamar) === parseInt(u.noKamar));
    if (kamar) {
      const updated = { ...kamar, meter_lama: String(u.lama), meter_baru: String(u.baru), tgl_input: tgl };
      await saveKamar(updated);
      // Catat tagihan listrik sebagai pemasukan jika terisi
      if (kamar.status === 'terisi') {
        await addPemasukan({
          tanggal: tgl,
          kamar: `Kamar ${u.noKamar}`,
          keterangan: `Tagihan Listrik ${u.pakai} kWh`,
          jumlah: String(u.pakai * TARIF_LISTRIK),
        });
      }
    }
  }

  await loadAllData();
  closeListrikModal();
  showToast(`✅ Listrik ${updates.length} kamar berhasil disimpan!`);
  hideLoading();
}

// ============================================================
// KEUANGAN
// ============================================================

function setupKeuanganEvents() {
  // Sub-tab keuangan
  document.querySelectorAll('.ktab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.ktab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.ktab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`ktab-${btn.dataset.ktab}`)?.classList.add('active');
    });
  });

  document.getElementById('btnSimpanPemasukan').addEventListener('click', simpanPemasukan);
  document.getElementById('btnSimpanPengeluaran').addEventListener('click', simpanPengeluaran);

  // Filter bulan
  document.getElementById('filterBulanPemasukan').addEventListener('change', renderPemasukan);
  document.getElementById('filterBulanPengeluaran').addEventListener('change', renderPengeluaran);
}

function populateKamarSelect() {
  const sel = document.getElementById('kamarPemasukan');
  for (let i = 1; i <= TOTAL_KAMAR; i++) {
    const opt = document.createElement('option');
    opt.value = `Kamar ${i}`;
    opt.textContent = `Kamar ${i}`;
    sel.appendChild(opt);
  }
}

function populateMonthFilters() {
  const now = new Date();
  const months = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('id-ID', { year: 'numeric', month: 'long' });
    months.push({ val, label });
  }

  ['filterBulanPemasukan', 'filterBulanPengeluaran'].forEach(id => {
    const sel = document.getElementById(id);
    months.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.val;
      opt.textContent = m.label;
      sel.appendChild(opt);
    });
  });
}

async function simpanPemasukan() {
  const tgl = document.getElementById('tglPemasukan').value;
  const kamar = document.getElementById('kamarPemasukan').value;
  const ket = document.getElementById('ketPemasukan').value.trim();
  const jml = parseFloat(document.getElementById('jmlPemasukan').value);

  if (!tgl || !kamar || !ket || isNaN(jml) || jml <= 0) {
    showToast('⚠️ Lengkapi semua field pemasukan!');
    return;
  }

  showLoading();
  const ok = await addPemasukan({ tanggal: tgl, kamar, keterangan: ket, jumlah: String(jml) });
  if (ok) {
    document.getElementById('ketPemasukan').value = '';
    document.getElementById('jmlPemasukan').value = '';
    await loadAllData();
    showToast('✅ Pemasukan berhasil disimpan!');
  } else {
    showToast('❌ Gagal menyimpan pemasukan.');
  }
  hideLoading();
}

async function simpanPengeluaran() {
  const tgl = document.getElementById('tglPengeluaran').value;
  const kat = document.getElementById('katPengeluaran').value;
  const ket = document.getElementById('ketPengeluaran').value.trim();
  const jml = parseFloat(document.getElementById('jmlPengeluaran').value);

  if (!tgl || !kat || !ket || isNaN(jml) || jml <= 0) {
    showToast('⚠️ Lengkapi semua field pengeluaran!');
    return;
  }

  showLoading();
  const ok = await addPengeluaran({ tanggal: tgl, kategori: kat, keterangan: ket, jumlah: String(jml) });
  if (ok) {
    document.getElementById('ketPengeluaran').value = '';
    document.getElementById('jmlPengeluaran').value = '';
    await loadAllData();
    showToast('✅ Pengeluaran berhasil disimpan!');
  } else {
    showToast('❌ Gagal menyimpan pengeluaran.');
  }
  hideLoading();
}

function renderPemasukan() {
  const filter = document.getElementById('filterBulanPemasukan').value;
  let data = [...allPemasukan].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  if (filter) data = data.filter(p => p.tanggal && p.tanggal.startsWith(filter));

  const el = document.getElementById('listPemasukan');
  if (data.length === 0) {
    el.innerHTML = '<p class="trx-empty">Belum ada pemasukan</p>';
    return;
  }
  el.innerHTML = data.map(p => trxItemHTML({ ...p, type: 'in' })).join('');
}

function renderPengeluaran() {
  const filter = document.getElementById('filterBulanPengeluaran').value;
  let data = [...allPengeluaran].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  if (filter) data = data.filter(p => p.tanggal && p.tanggal.startsWith(filter));

  const el = document.getElementById('listPengeluaran');
  if (data.length === 0) {
    el.innerHTML = '<p class="trx-empty">Belum ada pengeluaran</p>';
    return;
  }
  el.innerHTML = data.map(p => trxItemHTML({ ...p, type: 'out' })).join('');
}

function trxItemHTML(t) {
  const isIn = t.type === 'in';
  const icon  = isIn ? '💰' : '💸';
  const ket   = t.keterangan || t.kategori || '-';
  const kamar = isIn ? (t.kamar || '') : (t.kategori || '');
  return `
    <div class="trx-item">
      <div class="trx-icon ${isIn ? 'in' : 'out'}">${icon}</div>
      <div class="trx-info">
        <div class="trx-ket">${ket}</div>
        <div class="trx-sub">${formatTanggal(t.tanggal)} ${kamar ? '· ' + kamar : ''}</div>
      </div>
      <div class="trx-amount ${isIn ? 'in' : 'out'}">
        ${isIn ? '+' : '-'}${formatRupiah(parseFloat(t.jumlah || 0))}
      </div>
    </div>
  `;
}

// ============================================================
// LAPORAN
// ============================================================

function setupLaporanEvents() {
  document.getElementById('btnGenerateLaporan').addEventListener('click', generateLaporan);
}

function generateLaporan() {
  const filter = document.getElementById('filterLaporan').value;
  const resultEl = document.getElementById('laporanResult');

  if (!filter) {
    showToast('⚠️ Pilih bulan terlebih dahulu');
    return;
  }

  const [year, month] = filter.split('-');
  const label = new Date(parseInt(year), parseInt(month) - 1, 1)
    .toLocaleDateString('id-ID', { year: 'numeric', month: 'long' });

  // Filter data bulan ini
  const pBulan = allPemasukan.filter(p => p.tanggal && p.tanggal.startsWith(filter));
  const eBulan = allPengeluaran.filter(p => p.tanggal && p.tanggal.startsWith(filter));

  const totalPemasukan   = pBulan.reduce((s, p) => s + parseFloat(p.jumlah || 0), 0);
  const totalPengeluaran = eBulan.reduce((s, p) => s + parseFloat(p.jumlah || 0), 0);
  const saldo            = totalPemasukan - totalPengeluaran;

  // Total keseluruhan
  const totalPAll = allPemasukan.reduce((s, p) => s + parseFloat(p.jumlah || 0), 0);
  const totalEAll = allPengeluaran.reduce((s, p) => s + parseFloat(p.jumlah || 0), 0);
  const saldoAll  = totalPAll - totalEAll;

  // Breakdown pengeluaran per kategori
  const katMap = {};
  eBulan.forEach(e => {
    const k = e.kategori || 'Lain-lain';
    katMap[k] = (katMap[k] || 0) + parseFloat(e.jumlah || 0);
  });

  // Kamar terisi dan pendapatan per kamar
  const terisi = allKamar.filter(k => k.status === 'terisi');

  resultEl.innerHTML = `
    <div class="laporan-summary">
      <div class="laporan-title">📋 Laporan ${label}</div>
      <div class="laporan-row plus"><span>Total Pemasukan</span><span>${formatRupiah(totalPemasukan)}</span></div>
      <div class="laporan-row minus"><span>Total Pengeluaran</span><span>${formatRupiah(totalPengeluaran)}</span></div>
      <div class="laporan-row total"><span>SALDO BULAN INI</span><span style="color:${saldo >= 0 ? '#A8F5C8' : '#FFAAAA'}">${formatRupiah(saldo)}</span></div>
    </div>

    <div class="card mt-16">
      <div class="card-title">💰 Pemasukan (${pBulan.length} transaksi)</div>
      <div class="trx-list">
        ${pBulan.length === 0
          ? '<p class="trx-empty">Tidak ada pemasukan bulan ini</p>'
          : pBulan.sort((a,b) => (b.tanggal||'').localeCompare(a.tanggal||'')).map(p => trxItemHTML({...p, type:'in'})).join('')}
      </div>
    </div>

    <div class="card mt-16">
      <div class="card-title">💸 Pengeluaran (${eBulan.length} transaksi)</div>
      ${Object.keys(katMap).length > 0 ? `
        <div class="trx-list" style="margin-bottom:10px">
          ${Object.entries(katMap).map(([k,v]) => `
            <div class="trx-item" style="background:#FFF5E6">
              <div class="trx-icon out">📁</div>
              <div class="trx-info"><div class="trx-ket">${k}</div></div>
              <div class="trx-amount out">${formatRupiah(v)}</div>
            </div>`).join('')}
        </div>
      ` : ''}
      <div class="trx-list">
        ${eBulan.length === 0
          ? '<p class="trx-empty">Tidak ada pengeluaran bulan ini</p>'
          : eBulan.sort((a,b) => (b.tanggal||'').localeCompare(a.tanggal||'')).map(p => trxItemHTML({...p, type:'out'})).join('')}
      </div>
    </div>

    <div class="card mt-16">
      <div class="card-title">🏠 Status Kamar Bulan Ini</div>
      <div class="trx-list">
        ${terisi.length === 0 ? '<p class="trx-empty">Tidak ada kamar yang terisi</p>' : ''}
        ${terisi.sort((a,b) => parseInt(a.no_kamar)-parseInt(b.no_kamar)).map(k => `
          <div class="trx-item">
            <div class="trx-icon in">🛏️</div>
            <div class="trx-info">
              <div class="trx-ket">Kamar ${k.no_kamar} · ${k.nama_penghuni || '-'}</div>
              <div class="trx-sub">Masuk: ${formatTanggal(k.tgl_masuk)} · HP: ${k.hp_penghuni || '-'}</div>
            </div>
            <div class="trx-amount in">${formatRupiah(parseFloat(k.harga_sewa||0))}</div>
          </div>`).join('')}
      </div>
    </div>

    <div class="laporan-summary" style="background:linear-gradient(135deg,#2C1A0E,#5C3A1E);margin-top:16px">
      <div class="laporan-title">📊 Rekap Keseluruhan</div>
      <div class="laporan-row plus"><span>Total Pemasukan Semua</span><span>${formatRupiah(totalPAll)}</span></div>
      <div class="laporan-row minus"><span>Total Pengeluaran Semua</span><span>${formatRupiah(totalEAll)}</span></div>
      <div class="laporan-row total"><span>SALDO KESELURUHAN</span><span style="color:${saldoAll>=0?'#A8F5C8':'#FFAAAA'}">${formatRupiah(saldoAll)}</span></div>
    </div>
  `;
}

// ============================================================
// LOGOUT
// ============================================================

function setupLogout() {
  document.getElementById('btnLogout').addEventListener('click', () => {
    if (confirm('Yakin ingin keluar?')) {
      sessionStorage.clear();
      window.location.href = 'index.html';
    }
  });
}

// ============================================================
// UTILITIES
// ============================================================

function formatRupiah(angka) {
  return 'Rp ' + Math.round(angka).toLocaleString('id-ID');
}

function formatTanggal(str) {
  if (!str) return '-';
  try {
    return new Date(str).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return str;
  }
}

function showLoading(msg = 'Menyimpan data...') {
  const el = document.getElementById('loadingOverlay');
  if (el) {
    el.querySelector('p').textContent = msg;
    el.classList.remove('hidden');
  }
}

function hideLoading() {
  document.getElementById('loadingOverlay')?.classList.add('hidden');
}

let toastTimer;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
}
