import os
import sqlite3
from datetime import datetime, timedelta
from flask import Flask, render_template, request, jsonify, redirect, url_for, session, flash
from werkzeug.security import generate_password_hash, check_password_hash

# IMPORT SEMUA MODUL
from modules.osint import *
from modules.exploit import *
from modules.ddos import *

app = Flask(__name__)
app.secret_key = 'nexus_super_secret_key_123'
app.config['UPLOAD_FOLDER'] = '/tmp'

# --- INISIALISASI DATABASE ---
def init_db():
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    password TEXT NOT NULL,
                    role TEXT DEFAULT 'user',
                    expired_at TEXT DEFAULT 'Permanen',
                    is_active INTEGER DEFAULT 1
                )''')
    try:
        hashed_pw = generate_password_hash('admin123')
        c.execute("INSERT INTO users (username, password, role, expired_at) VALUES (?, ?, ?, ?)", ('admin', hashed_pw, 'admin', 'Permanen'))
        conn.commit()
    except sqlite3.IntegrityError:
        pass
    conn.close()

init_db()

# --- HELPER CEK LOGIN ---
def is_logged_in():
    if 'username' not in session: return False
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute("SELECT is_active, expired_at, role FROM users WHERE username=?", (session['username'],))
    user = c.fetchone()
    conn.close()
    
    if not user: return False
    if user[0] == 0: return False
    
    if user[1] != 'Permanen':
        try:
            exp_date = datetime.strptime(user[1], '%Y-%m-%d %H:%M:%S')
            if datetime.now() > exp_date: return False
        except: return False
    return True

# --- ROUTING UTAMA ---
@app.route('/')
def home():
    if is_logged_in(): return redirect(url_for('dashboard'))
    return redirect(url_for('login'))

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form['username']
        password = request.form['password']
        
        conn = sqlite3.connect('database.db')
        c = conn.cursor()
        c.execute("SELECT password, role, expired_at, is_active FROM users WHERE username=?", (username,))
        user = c.fetchone()
        conn.close()
        
        if user and check_password_hash(user[0], password):
            if user[3] == 0:
                flash('Akun lo di-banned/dinonaktifin sama Admin!', 'error')
                return redirect(url_for('login'))
            if user[2] != 'Permanen':
                exp_date = datetime.strptime(user[2], '%Y-%m-%d %H:%M:%S')
                if datetime.now() > exp_date:
                    flash('Akun lo udah kadaluarsa! Hubungi Admin.', 'error')
                    return redirect(url_for('login'))
            
            session['username'] = username
            session['role'] = user[1] # Simpan role di session
            return redirect(url_for('dashboard'))
        else:
            flash('Username atau Password salah!', 'error')
            return redirect(url_for('login'))
    
    return render_template('login.html')

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

@app.route('/dashboard')
def dashboard():
    if not is_logged_in(): return redirect(url_for('login'))
    # FIX: Kirim variabel session ke template biar tombol admin & logout muncul
    return render_template('dashboard.html', username=session['username'], session=session)

# --- ROUTING ADMIN PANEL ---
@app.route('/admin')
def admin():
    if not is_logged_in() or session.get('role') != 'admin':
        return "Akses Ditolak! Lu bukan Admin."
    
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute("SELECT id, username, role, expired_at, is_active FROM users")
    users = c.fetchall()
    conn.close()
    return render_template('admin.html', users=users)

@app.route('/admin/add_user', methods=['POST'])
def add_user():
    if session.get('role') != 'admin': return jsonify({"error": "Unauthorized"})
    
    username = request.form['username']
    password = request.form['password']
    days = int(request.form['days'])
    
    if days == 0:
        expired_at = 'Permanen'
    else:
        expired_at = (datetime.now() + timedelta(days=days)).strftime('%Y-%m-%d %H:%M:%S')
    
    try:
        conn = sqlite3.connect('database.db')
        c = conn.cursor()
        hashed_pw = generate_password_hash(password)
        c.execute("INSERT INTO users (username, password, role, expired_at) VALUES (?, ?, ?, ?)", (username, hashed_pw, 'user', expired_at))
        conn.commit()
        conn.close()
        flash('User berhasil ditambahin!', 'success')
    except sqlite3.IntegrityError:
        flash('Username udah dipake!', 'error')
        
    return redirect(url_for('admin'))

@app.route('/admin/delete_user/<int:user_id>', methods=['POST'])
def delete_user(user_id):
    if session.get('role') != 'admin': return jsonify({"error": "Unauthorized"})
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute("DELETE FROM users WHERE id=?", (user_id,))
    conn.commit()
    conn.close()
    flash('User berhasil dihapus!', 'success')
    return redirect(url_for('admin'))

@app.route('/admin/toggle_user/<int:user_id>', methods=['POST'])
def toggle_user(user_id):
    if session.get('role') != 'admin': return jsonify({"error": "Unauthorized"})
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute("SELECT is_active FROM users WHERE id=?", (user_id,))
    status = c.fetchone()[0]
    new_status = 0 if status == 1 else 1
    c.execute("UPDATE users SET is_active=? WHERE id=?", (new_status, user_id))
    conn.commit()
    conn.close()
    return redirect(url_for('admin'))

# --- API ROUTING UNTUK TOOLS ---
@app.route("/api/<tool>", methods=["POST"])
def api_route(tool):
    if not is_logged_in(): return jsonify({"error": "Unauthorized"}), 401
    
    if tool == "exif":
        if 'file' not in request.files: return jsonify({"error": "No file uploaded"})
        file = request.files['file']
        if file.filename == '': return jsonify({"error": "No selected file"})
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], file.filename)
        file.save(filepath)
        return jsonify(extract_exif(filepath))

    data = request.get_json()
    input_val = data.get("input", "")
    
    if tool == "username": return jsonify(check_username(input_val))
    elif tool == "domain": return jsonify(domain_info(input_val))
    elif tool == "email": return jsonify(email_name_lookup(input_val))
    elif tool == "phone": return jsonify(dox_phone(input_val))
    elif tool == "plat": return jsonify(cek_plat_nomor(input_val))
    elif tool == "ip": return jsonify(track_ip(input_val))
    elif tool == "geo": return jsonify(geo_intel(input_val))
    elif tool == "subdomain": return jsonify(find_subdomains(input_val))
    elif tool == "darkweb": return jsonify(search_darkweb(input_val))
    elif tool == "leakdb": return jsonify(scan_dumb_db(input_val))
    elif tool == "xss": return jsonify(scan_xss(input_val))
    elif tool == "sqli": return jsonify(scan_sqli(input_val))
    elif tool == "dirbuster": return jsonify(dir_buster(input_val))
    elif tool == "ddos": 
        layer = data.get("layer", "HTTP_GET")
        return jsonify(launch_ddos(input_val, layer_type=layer, threads=50, duration=10))
    return jsonify({"error": "Tool not found"})

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)