import re, requests, dns.resolver, whois, phonenumbers, exifread, os
from phonenumbers import geocoder, carrier, timezone
from bs4 import BeautifulSoup

def check_username(username):
    PLATFORMS = {"github": "https://github.com/{}", "instagram": "https://instagram.com/{}", "twitter": "https://twitter.com/{}", "reddit": "https://reddit.com/user/{}", "tiktok": "https://tiktok.com/@{}", "facebook": "https://facebook.com/{}", "pinterest": "https://pinterest.com/{}", "youtube": "https://youtube.com/@{}"}
    results = {}
    for name, url_format in PLATFORMS.items():
        try:
            r = requests.get(url_format.format(username), timeout=5)
            results[name] = {"status": "Ditemukan" if r.status_code == 200 else "Tidak Ditemukan", "link": url_format.format(username) if r.status_code == 200 else None}
        except: results[name] = {"status": "Error", "link": None}
    return results

def domain_info(domain):
    data = {}
    try:
        w = whois.whois(domain)
        data["registrar"] = w.registrar
        data["creation_date"] = str(w.creation_date)
        data["expiration_date"] = str(w.expiration_date)
    except Exception as e: data["whois_error"] = str(e)
    for record in ["A", "MX", "NS", "TXT"]:
        try: data[record] = [str(a) for a in dns.resolver.resolve(domain, record)]
        except: data[record] = []
    return data

def email_name_lookup(email):
    if not re.match(r"[^@]+@[^@]+\.[^@]+", email): return {"error": "Format email tidak valid"}
    try:
        response = requests.get(f"https://api.xposedornot.com/v1/check-email/{email}", headers={"User-Agent": "Mozilla/5.0"}, timeout=10)
        if response.status_code == 200:
            data = response.json()
            breached = data.get("breaches", [])
            # PENGAMAN: Cek apakah breached itu list, kalo iya ambil yang pertama
            if isinstance(breached, list) and len(breached) > 0:
                breached = breached[0]
            elif isinstance(breached, list):
                breached = []
                
            return {"email": email, "status": "BOCOR", "total": len(breached) if isinstance(breached, list) else 1, "sumber": breached if breached else "Tidak ada detail", "info": "Segera ganti password!"}
        elif response.status_code == 404: return {"email": email, "status": "AMAN", "info": "Email tidak ditemukan dalam database kebocoran."}
        return {"error": "API Error"}
    except Exception as e: return {"error": str(e)}

def dox_phone(number):
    try:
        parsed = phonenumbers.parse(number, "ID")
        if not phonenumbers.is_valid_number(parsed): return {"error": "Nomor tidak valid"}
        operator = carrier.name_for_number(parsed, "id")
        region = geocoder.description_for_number(parsed, "id")
        ip_provider, lokasi_provider, lat, lon = "N/A", "N/A", "-7.25", "112.75"
        if operator:
            op_domain = {"Telkomsel": "telkomsel.com", "Indosat": "indosat.com", "XL": "xl.co.id", "Tri": "tri.co.id", "Smartfren": "smartfren.com"}.get(operator, operator.replace(" ", "").lower() + ".com")
            try:
                res = requests.get(f"http://ip-api.com/json/{op_domain}?fields=status,city,regionName,country,lat,lon,query", timeout=5).json()
                if res.get("status") == "success":
                    ip_provider = res.get("query")
                    lokasi_provider = f"{res.get('city')}, {res.get('regionName')}, {res.get('country')}"
                    lat, lon = str(res.get("lat")), str(res.get("lon"))
            except: pass
        koordinat_gabungan = f"{lat},{lon}"
        maps_link = f"https://www.google.com/maps?q={koordinat_gabungan}"
        contact_name = "Tidak terdeteksi (Private)"
        contact_photo = "N/A"
        socmed_links = []
        try:
            headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
            sync_res = requests.get(f"https://sync.me/search/?number={parsed.national_number}", headers=headers, timeout=5)
            if sync_res.status_code == 200:
                soup = BeautifulSoup(sync_res.text, 'html.parser')
                name_tag = soup.find('div', class_='profile-name')
                img_tag = soup.find('img', class_='profile-photo')
                if name_tag: contact_name = name_tag.text.strip()
                if img_tag and img_tag.get('src'): contact_photo = img_tag.get('src')
                if contact_name != "Tidak terdeteksi (Private)":
                    socmed_links.append(f"https://www.facebook.com/search/top?q={contact_name.replace(' ', '%20')}")
                    socmed_links.append(f"https://www.instagram.com/{contact_name.replace(' ', '')}")
        except Exception: pass
        return {"intl_format": phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.INTERNATIONAL), "national_format": phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.NATIONAL), "line_type": "MOBILE" if phonenumbers.number_type(parsed) == 1 else "FIXED_LINE", "carrier": operator, "region": region, "ip_provider": ip_provider, "lokasi_provider": lokasi_provider, "koordinat": koordinat_gabungan, "maps_link": maps_link, "contact_name": contact_name, "contact_photo": contact_photo, "socmed_links": socmed_links}
    except Exception as e: return {"error": str(e)}

PLAT_CODES = {"A": "Banten", "B": "DKI Jakarta", "D": "Bandung", "F": "Bogor", "L": "Surabaya", "N": "Malang", "P": "Jember", "R": "Banyumas", "S": "Bojonegoro", "W": "Sidoarjo", "Z": "Garut", "AB": "Yogyakarta", "AD": "Surakarta", "BA": "Sumatera Barat", "BB": "Sumatera Utara", "BE": "Lampung", "BG": "Sumatera Selatan", "DK": "Bali", "KT": "Kalimantan Timur", "DB": "Sulawesi Utara", "DP": "Sulawesi Selatan", "DE": "Maluku", "PA": "Papua"}
def cek_plat_nomor(plat):
    plat = plat.upper().replace(" ", "")
    kode = "".join([c for c in plat if c.isalpha()])
    region = PLAT_CODES.get(kode[:2]) or PLAT_CODES.get(kode[:1])
    return {"plat": plat, "wilayah": region if region else "Tidak Diketahui", "status": "Terdeteksi" if region else "Gagal"}

def track_ip(ip_address):
    if not ip_address: return {"error": "IP Kosong"}
    try:
        data = requests.get(f"http://ip-api.com/json/{ip_address}?fields=status,message,continent,country,regionName,city,zip,lat,lon,timezone,isp,org,as,query", timeout=10).json()
        if data.get("status") == "fail": return {"error": data.get("message")}
        return {"ip": data.get("query"), "benua": data.get("continent"), "negara": data.get("country"), "region": data.get("regionName"), "kota": data.get("city"), "zip": data.get("zip"), "latitude": data.get("lat"), "longitude": data.get("lon"), "timezone": data.get("timezone"), "isp": data.get("isp"), "organisasi": data.get("org"), "asn": data.get("as"), "maps_link": f"https://www.google.com/maps?q={data.get('lat')},{data.get('lon')}"}
    except Exception as e: return {"error": str(e)}

def extract_exif(filepath):
    try:
        with open(filepath, 'rb') as f: tags = exifread.process_file(f)
        if not tags: return {"status": "Tidak ada metadata EXIF"}
        result = {tag: str(value) for tag, value in tags.items() if tag not in ('JPEGThumbnail', 'TIFFThumbnail', 'Filename', 'EXIF MakerNote')}
        lat, lat_ref, lon, lon_ref = tags.get('GPS GPSLatitude'), tags.get('GPS GPSLatitudeRef'), tags.get('GPS GPSLongitude'), tags.get('GPS GPSLongitudeRef')
        if lat and lon:
            def to_deg(values, ref):
                d = float(values.values[0].num) / float(values.values[0].den); m = float(values.values[1].num) / float(values.values[1].den); s = float(values.values[2].num) / float(values.values[2].den)
                deg = d + (m / 60.0) + (s / 3600.0)
                return -deg if ref.values[0] in ['S', 'W'] else deg
            result["Maps_Link"] = f"https://www.google.com/maps?q={to_deg(lat, lat_ref)},{to_deg(lon, lon_ref)}"
        return result
    except Exception as e: return {"error": str(e)}
    finally:
        if os.path.exists(filepath): os.remove(filepath)

def geo_intel(coord_str):
    try:
        lat, lon = map(float, coord_str.split(','))
        res = requests.get(f"https://nominatim.openstreetmap.org/reverse?format=json&lat={lat}&lon={lon}", headers={"User-Agent": "OSINT-Tool"}, timeout=10).json()
        return {"koordinat": coord_str, "alamat_lengkap": res.get("display_name", "Tidak ditemukan"), "tipe": res.get("type", "N/A"), "maps_link": f"https://www.google.com/maps?q={lat},{lon}"}
    except Exception as e: return {"error": "Format salah. Gunakan koma (contoh: -6.2088, 106.8456)"}

def find_subdomains(domain):
    try:
        r = requests.get(f"https://crt.sh/?q=%25.{domain}&output=json", timeout=15)
        if r.status_code == 200:
            subs = set()
            for item in r.json():
                for sub in item.get("name_value", "").split("\n"): subs.add(sub)
            return {"domain": domain, "total": len(subs), "subdomains": list(subs)}
        return {"error": "Gagal fetch"}
    except Exception as e: return {"error": str(e)}

def search_darkweb(query):
    try:
        soup = BeautifulSoup(requests.get(f"https://ahmia.fi/search/?q={query}", headers={"User-Agent": "Mozilla/5.0"}, timeout=15).text, "html.parser")
        results = [{"judul": i.find("h4").text.strip(), "url_onion": i.find("a")["href"]} for i in soup.find_all("li", class_="result")[:5] if i.find("h4") and i.find("a")]
        return {"query": query, "hasil": results}
    except Exception as e: return {"error": str(e)}
