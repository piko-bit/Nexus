let currentTab = 'username';
let currentCat = 'osint';
let rawResultText = "";

const tabConfig = {
  'username': { title: 'USERNAME CHECKER', icon: '@', placeholder: 'Masukkan Username Target', endpoint: '/api/username', isFile: false },
  'email': { title: 'EMAIL LEAK CHECKER', icon: '✉', placeholder: 'Masukkan Alamat Email', endpoint: '/api/email', isFile: false },
  'phone': { title: 'DOXING NOMOR HP', icon: '📞', placeholder: 'Masukkan Nomor HP (08xxx)', endpoint: '/api/phone', isFile: false },
  'plat': { title: 'PELACAKAN PLAT NOMOR', icon: '🚗', placeholder: 'Masukkan Plat Nomor (B 1234 XYZ)', endpoint: '/api/plat', isFile: false },
  'ip': { title: 'TRACK ALAMAT IP', icon: '🌐', placeholder: 'Masukkan IP (8.8.8.8)', endpoint: '/api/ip', isFile: false },
  'geo': { title: 'GEO-INTEL (KOORDINAT)', icon: '📍', placeholder: 'Masukkan Koordinat (-6.2, 106.8)', endpoint: '/api/geo', isFile: false },
  'exif': { title: 'EXIF & GEOLOCATION', icon: '🖼', placeholder: '', endpoint: '/api/exif', isFile: true },
  'domain': { title: 'DOMAIN INTELLIGENCE', icon: '🌍', placeholder: 'Masukkan Domain (google.com)', endpoint: '/api/domain', isFile: false },
  'subdomain': { title: 'SUBDOMAIN ENUMERATION', icon: '📡', placeholder: 'Masukkan Domain Target', endpoint: '/api/subdomain', isFile: false },
  'dirbuster': { title: 'DIRECTORY BUSTER', icon: '📂', placeholder: 'Masukkan URL (http://target.com)', endpoint: '/api/dirbuster', isFile: false },
  'darkweb': { title: 'DARK WEB SEARCH', icon: '🕵️', placeholder: 'Masukkan Kata Kunci', endpoint: '/api/darkweb', isFile: false },
  'leakdb': { title: 'PHANTOM LEAK AGGREGATOR', icon: '🗄', placeholder: 'Masukkan Target (Email/URL)', endpoint: '/api/leakdb', isFile: false },
  'xss': { title: 'CRIMSON XSS INJECTOR', icon: '⚡', placeholder: 'Masukkan URL Target', endpoint: '/api/xss', isFile: false },
  'sqli': { title: 'OBSIDIAN SQL BLADE', icon: '💉', placeholder: 'URL dengan Parameter (?id=1)', endpoint: '/api/sqli', isFile: false },
  'ddos': { title: 'VORTEX FLOOD', icon: '💥', placeholder: 'URL Target', endpoint: '/api/ddos', isFile: false }
};

function switchCategory(cat) {
  currentCat = cat;
  
  // Set tombol mode
  document.getElementById('btn-osint').className = cat === 'osint' ? 'cat-btn active-osint' : 'cat-btn';
  document.getElementById('btn-exploit').className = cat === 'exploit' ? 'cat-btn active-exploit' : 'cat-btn';
  
  const modeStatus = document.getElementById('modeStatus');
  if(modeStatus) {
      modeStatus.innerText = cat.toUpperCase();
      modeStatus.style.color = cat === 'osint' ? 'var(--neon-cyan)' : 'var(--neon-red)';
  }

  // Sembunyikan semua tab dulu, baru munculin yang sesuai kategori
  document.querySelectorAll('.tab-btn').forEach(b => {
    if (b.dataset.cat === cat) {
        b.style.display = 'block'; // Paksa munculin
    } else {
        b.style.display = 'none'; // Paksa sembunyiin
    }
  });

  // Klik otomatis tab pertama
  const firstTab = document.querySelector(`.tab-btn[data-cat="${cat}"]`);
  if(firstTab) firstTab.click();
}

function switchTab(tab, btn) {
  currentTab = tab;
  
  // Reset active state
  document.querySelectorAll('.tab-btn').forEach(b => { 
      b.classList.remove('active-osint', 'active-exploit'); 
  });
  btn.classList.add(currentCat === 'osint' ? 'active-osint' : 'active-exploit');
  
  const config = tabConfig[tab];
  document.getElementById('panelTitle').innerText = config.title;
  
  // Reset input form
  document.getElementById('textInputGroup').style.display = 'flex';
  document.getElementById('fileInputGroup').style.display = 'none';
  document.getElementById('ddosSelectGroup').style.display = 'none';

  if (config.isFile) {
    document.getElementById('textInputGroup').style.display = 'none';
    document.getElementById('fileInputGroup').style.display = 'flex';
  } else if (tab === 'ddos') {
    document.getElementById('ddosSelectGroup').style.display = 'flex';
  }

  if (!config.isFile) {
    document.getElementById('inputIcon').innerText = config.icon;
    document.getElementById('inputField').placeholder = config.placeholder;
    document.getElementById('inputField').value = '';
  }

  document.getElementById('statusLabel').innerText = 'IDLE';
  document.getElementById('resultBody').innerHTML = '<p class="placeholder-text">Menunggu input target...</p>';
  document.getElementById('btnCopy').style.display = 'none';
  rawResultText = "";
}

async function executeSearch() {
  const config = tabConfig[currentTab];
  const resultBody = document.getElementById('resultBody');
  const statusLabel = document.getElementById('statusLabel');
  
  let fetchOptions = { method: 'POST' };
  let payload = {};

  if (config.isFile) {
    const fileField = document.getElementById('fileField');
    if (!fileField.files.length) { alert('Pilih foto dulu!'); return; }
    const formData = new FormData();
    formData.append('file', fileField.files[0]);
    fetchOptions.body = formData;
  } else {
    const input = document.getElementById('inputField').value.trim();
    if (!input) { alert('Isi target dulu!'); return; }
    payload.input = input;
    
    if (currentTab === 'ddos') {
        payload.layer = document.getElementById('layerSelect').value;
    }
    
    fetchOptions.headers = { 'Content-Type': 'application/json' };
    fetchOptions.body = JSON.stringify(payload);
  }

  resultBody.innerHTML = `<div class="loader-container"><div class="spinner"></div><div class="typing-text">MENGUMPULKAN DATA...</div></div>`;
  statusLabel.innerText = 'SCANNING...';
  statusLabel.style.color = 'var(--neon-green)';
  document.getElementById('btnCopy').style.display = 'none';

  await new Promise(r => setTimeout(r, 800)); 

  try {
    const response = await fetch(config.endpoint, fetchOptions);
    const data = await response.json();
    
    let htmlOutput = `<pre>${JSON.stringify(data, null, 2)}</pre>`;
    rawResultText = JSON.stringify(data, null, 2);

    if (currentTab === 'username') {
      htmlOutput = '<div class="result-box">';
      for (const [platform, info] of Object.entries(data)) {
        if (info.status === 'Ditemukan' && info.link) htmlOutput += `<div class="item"><span class="label">[+] ${platform.toUpperCase()}</span><span class="value"><a href="${info.link}" target="_blank">${info.link}</a></span></div>`;
        else htmlOutput += `<div class="item"><span class="label" style="color:#8b949e;">[-] ${platform.toUpperCase()}</span><span class="value" style="color:#8b949e;">${info.status}</span></div>`;
      }
      htmlOutput += `<div class="footer">┈┈┈ < Piko-Osint > ┈┈┈</div></div>`;
    } 
    
    else if (currentTab === 'email') {
      if (data.error) htmlOutput = `<div style="color: red;">Error: ${data.error}</div>`;
      else if (data.status === 'BOCOR') {
        htmlOutput = `<div class="result-box" style="color: #ff3333; font-weight:bold;">⚠️ EMAIL BOCOR DITEMUKAN!</div>`;
        htmlOutput += `<div class="result-box"><div class="item"><span class="label">Total Kebocoran:</span><span class="value" style="color:red;">${data.total}</span></div>`;
        htmlOutput += `<div class="item"><span class="label">Sumber Website:</span><span class="value" style="color:red;">${data.sumber.join(', ')}</span></div>`;
        htmlOutput += `<div class="footer">┈┈┈ < Piko-Osint > ┈┈┈</div></div>`;
      } else {
        htmlOutput = `<div class="result-box" style="color: var(--neon-green); font-weight:bold;">✅ EMAIL AMAN</div>`;
        htmlOutput += `<div class="result-box"><div class="item"><span class="label">Status:</span><span class="value">${data.info}</span></div>`;
        htmlOutput += `<div class="footer">┈┈┈ < Piko-Osint > ┈┈┈</div></div>`;
      }
    }

    else if (currentTab === 'phone') {
      if (data.error) htmlOutput = `<div style="color: red;">Error: ${data.error}</div>`;
      else {
        let photoHTML = data.contact_photo !== "N/A" ? `<img src="${data.contact_photo}" class="profile-photo" alt="Profile">` : `<div class="profile-photo" style="background:#333; display:flex; align-items:center; justify-content:center; font-size:10px;">No Photo</div>`;
        
        let socmedHTML = "Tidak terdeteksi";
        if (data.socmed_links && Array.isArray(data.socmed_links) && data.socmed_links.length > 0) {
            socmedHTML = data.socmed_links.map(link => `<a href="${link}" target="_blank">${link}</a>`).join('<br>');
        }
        
        rawResultText = `[-] 👤 Nama Kontak: ${data.contact_name}\n`;
        rawResultText += `[-] 📞 Intl. Format: ${data.intl_format}\n`;
        rawResultText += `[-] ✍️ National Format: ${data.national_format}\n`;
        rawResultText += `[-] 💡 Line Type: ${data.line_type}\n`;
        rawResultText += `[-] 📶 Carrier: ${data.carrier}\n`;
        rawResultText += `[-] 🏙️ Region: ${data.region}\n`;
        rawResultText += `[-] 🌐 IP Provider: ${data.ip_provider}\n`;
        rawResultText += `[-] 🏢 Lokasi Provider: ${data.lokasi_provider}\n`;
        rawResultText += `[-] 📍 Koordinat Gabungan: ${data.koordinat}\n`;
        rawResultText += `[-] 🗺️ Maps: ${data.maps_link}\n`;
        rawResultText += `[-] 🔗 Socmed Terkait: ${data.socmed_links.length > 0 ? data.socmed_links.join(', ') : 'Tidak terdeteksi'}\n`;
        rawResultText += `┈┈┈ < Piko-Osint > ┈┈┈`;

        htmlOutput = `
        <div class="result-box">
          ${photoHTML}
          <div class="item"><span class="label">[-] 👤 Nama Kontak:</span><span class="value">${data.contact_name}</span></div>
          <div class="item"><span class="label">[-] 📞 Intl. Format:</span><span class="value">${data.intl_format}</span></div>
          <div class="item"><span class="label">[-] ✍️ National Format:</span><span class="value">${data.national_format}</span></div>
          <div class="item"><span class="label">[-] 💡 Line Type:</span><span class="value">${data.line_type}</span></div>
          <div class="item"><span class="label">[-] 📶 Carrier:</span><span class="value">${data.carrier}</span></div>
          <div class="item"><span class="label">[-] 🏙️ Region:</span><span class="value">${data.region}</span></div>
          <div class="item"><span class="label">[-] 🌐 IP Provider:</span><span class="value">${data.ip_provider}</span></div>
          <div class="item"><span class="label">[-] 🏢 Lokasi Provider:</span><span class="value">${data.lokasi_provider}</span></div>
          <div class="item"><span class="label">[-] 📍 Koordinat Gabungan:</span><span class="value">${data.koordinat}</span></div>
          <div class="item"><span class="label">[-] 🗺️ Maps:</span><span class="value"><a href="${data.maps_link}" target="_blank">Buka Google Maps</a></span></div>
          <div class="item"><span class="label">[-] 🔗 Socmed Terkait:</span><span class="value">${socmedHTML}</span></div>
          <div class="footer">┈┈┈ < Piko-Osint > ┈┈┈</div>
        </div>`;
      }
    }

    else if (currentTab === 'ip') {
      if (data.error) htmlOutput = `<div style="color: red;">Error: ${data.error}</div>`;
      else {
        rawResultText = `[-] IP Address: ${data.ip}\n[-] Negara: ${data.negara} (${data.benua})\n[-] Region: ${data.region}\n[-] Kota: ${data.kota} (${data.zip})\n[-] ISP: ${data.isp}\n[-] Organisasi: ${data.organisasi}\n[-] ASN: ${data.asn}\n[-] Koordinat: ${data.latitude}, ${data.longitude}\n[-] Maps: ${data.maps_link}\n┈┈┈ < Piko-Osint > ┈┈┈`;
        htmlOutput = `
        <div class="result-box">
          <div class="header">IP Intelligence Report</div>
          <div class="item"><span class="label">[-] IP Address:</span><span class="value">${data.ip}</span></div>
          <div class="item"><span class="label">[-] Negara:</span><span class="value">${data.negara} (${data.benua})</span></div>
          <div class="item"><span class="label">[-] Region:</span><span class="value">${data.region}</span></div>
          <div class="item"><span class="label">[-] Kota:</span><span class="value">${data.kota} (${data.zip})</span></div>
          <div class="item"><span class="label">[-] ISP:</span><span class="value">${data.isp}</span></div>
          <div class="item"><span class="label">[-] Organisasi:</span><span class="value">${data.organisasi}</span></div>
          <div class="item"><span class="label">[-] ASN:</span><span class="value">${data.asn}</span></div>
          <div class="item"><span class="label">[-] Koordinat:</span><span class="value">${data.latitude}, ${data.longitude}</span></div>
          <div class="item"><span class="label">[-] Maps:</span><span class="value"><a href="${data.maps_link}" target="_blank">Buka Google Maps</a></span></div>
          <div class="footer">┈┈┈ < Piko-Osint > ┈┈┈</div>
        </div>`;
      }
    }

    else if (currentTab === 'geo') {
      if (data.error) htmlOutput = `<div style="color: red;">Error: ${data.error}</div>`;
      else {
        rawResultText = `[-] Koordinat: ${data.koordinat}\n[-] Alamat: ${data.alamat_lengkap}\n[-] Tipe: ${data.tipe}\n[-] Maps: ${data.maps_link}\n┈┈┈ < Piko-Osint > ┈┈┈`;
        htmlOutput = `
        <div class="result-box">
          <div class="header">Geolocation Intel</div>
          <div class="item"><span class="label">[-] Koordinat:</span><span class="value">${data.koordinat}</span></div>
          <div class="item"><span class="label">[-] Alamat:</span><span class="value">${data.alamat_lengkap}</span></div>
          <div class="item"><span class="label">[-] Tipe:</span><span class="value">${data.tipe}</span></div>
          <div class="item"><span class="label">[-] Maps:</span><span class="value"><a href="${data.maps_link}" target="_blank">Buka Google Maps</a></span></div>
          <div class="footer">┈┈┈ < Piko-Osint > ┈┈┈</div>
        </div>`;
      }
    }
    
    else if (currentTab === 'ddos') {
        if (data.error) htmlOutput = `<div style="color: red;">Error: ${data.error}</div>`;
        else {
            rawResultText = `[-] Target: ${data.target}\n[-] Layer: ${data.layer_serangan}\n[-] Duration: ${data.duration}s\n[-] Threads: ${data.threads}\n[-] Berhasil: ${data.berhasil}\n[-] Gagal: ${data.gagal}\n┈┈┈ < Piko-Osint > ┈┈┈`;
            htmlOutput = `
            <div class="result-box">
              <div class="header">VORTEX FLOOD REPORT</div>
              <div class="item"><span class="label">[-] Target:</span><span class="value">${data.target}</span></div>
              <div class="item"><span class="label">[-] Layer:</span><span class="value">${data.layer_serangan}</span></div>
              <div class="item"><span class="label">[-] Duration:</span><span class="value">${data.duration} detik</span></div>
              <div class="item"><span class="label">[-] Threads:</span><span class="value">${data.threads}</span></div>
              <div class="item"><span class="label">[-] Request Berhasil:</span><span class="value" style="color:var(--neon-green);">${data.berhasil}</span></div>
              <div class="item"><span class="label">[-] Request Gagal:</span><span class="value" style="color:red;">${data.gagal}</span></div>
              <div class="footer">┈┈┈ < Piko-Osint > ┈┈┈</div>
            </div>`;
        }
    }

    if (!data.error) document.getElementById('btnCopy').style.display = 'block';
    
    resultBody.innerHTML = htmlOutput;
    statusLabel.innerText = 'SELESAI';
    statusLabel.style.color = 'var(--neon-green)';
  } catch (err) {
    resultBody.innerHTML = `<p style="color: red;">Error: ${err.message}</p>`;
    statusLabel.innerText = 'GAGAL';
    statusLabel.style.color = 'red';
  }
}

function copyResult() {
  if (!rawResultText) return;
  
  const textarea = document.createElement('textarea');
  textarea.value = rawResultText;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    document.execCommand('copy');
  } catch (err) {
    console.error('Fallback: Oops, unable to copy', err);
  }
  document.body.removeChild(textarea);

  const btn = document.getElementById('btnCopy');
  const originalText = btn.innerText;
  btn.innerText = '✅ BERHASIL DISALIN!';
  btn.style.color = '#00ff41';
  btn.style.borderColor = '#00ff41';
  setTimeout(() => {
    btn.innerText = originalText;
    btn.style.color = 'var(--neon-cyan)';
    btn.style.borderColor = 'var(--neon-cyan)';
  }, 2000);
}

window.onload = function() {
    switchCategory('osint');
};
