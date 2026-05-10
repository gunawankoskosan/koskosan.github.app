// sheets.js - menggunakan Google Apps Script sebagai backend
const API_BASE_URL = 'https://script.google.com/macros/s/AKfycbxYTU_tMo3UVYxxBdTaRpMAYpTgIzLs4Md2tNiB3k0ocL2CIXLWjZx21mUZD9_tVGCT/exec'; // GANTI
const SECRET_TOKEN = 'KosGunawan';

// Fungsi pemanggil API bersama
async function callApi(action, additionalData = {}) {
  const payload = { action, token: SECRET_TOKEN, ...additionalData };
  const response = await fetch(API_BASE_URL, {
    method: 'POST',
    mode: 'cors', // atau 'no-cors', tapi cors lebih baik
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (result.status !== 'ok') throw new Error(result.message || 'API error');
  return result.data;
}

// ========== KAMAR ==========
async function getAllKamar() {
  try {
    const data = await callApi('getKamar');
    if (!data || data.length < 2) return generateDefaultKamar();
    const headers = data[0];
    const kamarList = [];
    for (let i = 1; i < data.length; i++) {
      const obj = {};
      headers.forEach((h, idx) => obj[h] = data[i][idx] || '');
      obj._rowNum = i + 1; // baris di sheet (1-index, baris1 header)
      kamarList.push(obj);
    }
    // Pastikan 13 kamar ada
    for (let i = 1; i <= 13; i++) {
      if (!kamarList.some(k => parseInt(k.no_kamar) === i)) {
        kamarList.push(generateDefaultKamarRow(i));
      }
    }
    kamarList.sort((a,b) => parseInt(a.no_kamar) - parseInt(b.no_kamar));
    return kamarList;
  } catch (err) {
    console.error(err);
    return generateDefaultKamar();
  }
}

async function saveKamar(kamarData) {
  const row = [
    kamarData.no_kamar, kamarData.status, kamarData.nama_penghuni, kamarData.hp_penghuni,
    kamarData.tgl_masuk, kamarData.harga_sewa, kamarData.meter_lama, kamarData.meter_baru,
    kamarData.tgl_input, kamarData.catatan
  ];
  const result = await callApi('saveKamar', { row, rowNum: kamarData._rowNum });
  return result.success === true;
}

function generateDefaultKamarRow(no) {
  return {
    no_kamar: String(no), status: 'kosong', nama_penghuni: '', hp_penghuni: '',
    tgl_masuk: '', harga_sewa: '', meter_lama: '0', meter_baru: '0', tgl_input: '', catatan: '',
    _rowNum: null, _isNew: true
  };
}

function generateDefaultKamar() {
  return Array.from({ length: 13 }, (_, i) => generateDefaultKamarRow(i+1));
}

// ========== PEMASUKAN ==========
async function getAllPemasukan() {
  const data = await callApi('getPemasukan');
  if (!data || data.length < 2) return [];
  const headers = data[0];
  const list = [];
  for (let i = 1; i < data.length; i++) {
    const obj = {};
    headers.forEach((h, idx) => obj[h] = data[i][idx] || '');
    list.push(obj);
  }
  return list;
}

async function addPemasukan(payload) {
  const row = [
    'PMS-' + Date.now(),
    payload.tanggal,
    payload.kamar,
    payload.keterangan,
    payload.jumlah,
    new Date().toLocaleDateString('id-ID')
  ];
  const result = await callApi('addPemasukan', { row });
  return result.success === true;
}

// ========== PENGELUARAN ==========
async function getAllPengeluaran() {
  const data = await callApi('getPengeluaran');
  if (!data || data.length < 2) return [];
  const headers = data[0];
  const list = [];
  for (let i = 1; i < data.length; i++) {
    const obj = {};
    headers.forEach((h, idx) => obj[h] = data[i][idx] || '');
    list.push(obj);
  }
  return list;
}

async function addPengeluaran(payload) {
  const row = [
    'PKL-' + Date.now(),
    payload.tanggal,
    payload.kategori,
    payload.keterangan,
    payload.jumlah,
    new Date().toLocaleDateString('id-ID')
  ];
  const result = await callApi('addPengeluaran', { row });
  return result.success === true;
}