/*
  BitB Demo — Target Website
  ===========================
  A realistic-looking "SecureBank" web app with:
    - Login page (admin / admin123)
    - Session cookie issued on login
    - Protected dashboard (requires valid session)
    - API endpoint showing session data
    - /steal endpoint simulating cookie theft demo

  Host on: Railway, Render, Cyclic (all free)
  Node version: 18+
*/

const express    = require('express');
const session    = require('express-session');
const bodyParser = require('body-parser');
const path       = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ────────────────────────────────────────────
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

app.use(session({
  name:   'SESSIONID',          // visible name in devtools
  secret: 'super-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,             // demo: explain what this means
    secure:   false,            // set true in production
    maxAge:   1000 * 60 * 30,  // 30 minutes
  }
}));

// ── Fake user database ────────────────────────────────────
const USERS = {
  admin: {
    password: 'admin123',
    name:     'Admin User',
    email:    'admin@securebank.com',
    role:     'Administrator',
    balance:  '$1,284,500.00',
    account:  'ACC-0042-XXXX',
  },
  john: {
    password: 'john123',
    name:     'John Smith',
    email:    'john@securebank.com',
    role:     'Customer',
    balance:  '$12,450.75',
    account:  'ACC-1337-XXXX',
  }
};

// ── Auth middleware ───────────────────────────────────────
function requireAuth(req, res, next) {
  if (req.session && req.session.user) return next();
  res.redirect('/login?reason=unauthorized');
}


// ════════════════════════════════════════════════════════
//  GET /  →  redirect to dashboard or login
// ════════════════════════════════════════════════════════
app.get('/', (req, res) => {
  res.redirect(req.session.user ? '/dashboard' : '/login');
});


// ════════════════════════════════════════════════════════
//  GET /login  →  login page
// ════════════════════════════════════════════════════════
app.get('/login', (req, res) => {
  const reason = req.query.reason;
  res.send(loginPage(reason));
});


// ════════════════════════════════════════════════════════
//  POST /login  →  authenticate
// ════════════════════════════════════════════════════════
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = USERS[username];

  if (!user || user.password !== password) {
    return res.send(loginPage('invalid'));
  }

  // ── Issue session cookie ──────────────────────────────
  // THIS is the cookie attackers want to steal.
  // Once they have it, they never need the password again.
  req.session.user = {
    username,
    name:    user.name,
    email:   user.email,
    role:    user.role,
    loginAt: new Date().toISOString(),
  };

  res.redirect('/dashboard');
});


// ════════════════════════════════════════════════════════
//  GET /dashboard  →  protected page
// ════════════════════════════════════════════════════════
app.get('/dashboard', requireAuth, (req, res) => {
  const user = USERS[req.session.user.username];
  res.send(dashboardPage(req.session.user, user));
});


// ════════════════════════════════════════════════════════
//  GET /session-info  →  JSON showing current session
//  Students can call this in devtools to see session data
// ════════════════════════════════════════════════════════
app.get('/session-info', requireAuth, (req, res) => {
  res.json({
    session_id:   req.sessionID,
    user:         req.session.user,
    cookie_name:  'SESSIONID',
    cookie_value: req.cookies ? req.cookies['SESSIONID'] : 'check devtools',
    expires_in:   '30 minutes from login',
    note:         'An attacker with this session ID can access your account without your password'
  });
});


// ════════════════════════════════════════════════════════
//  GET /logout
// ════════════════════════════════════════════════════════
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login?reason=loggedout');
});


// ════════════════════════════════════════════════════════
//  GET /cookie-demo  →  visual session hijack demo page
//  Instructor opens this to demonstrate cookie reuse
// ════════════════════════════════════════════════════════
app.get('/cookie-demo', (req, res) => {
  res.send(cookieDemoPage());
});


// ════════════════════════════════════════════════════════
//  POST /hijack  →  accepts a session ID and "replays" it
//  Simulates what an attacker does with a stolen cookie
// ════════════════════════════════════════════════════════
app.post('/hijack', (req, res) => {
  const { session_id } = req.body;
  // In a real attack, attacker sets the cookie in their browser.
  // This endpoint simulates that for demo purposes.
  res.json({
    status: 'demo',
    message: `In a real attack, the attacker would set the cookie SESSIONID=${session_id} in their browser and navigate to /dashboard — they would be logged in as the victim with no password needed.`,
    next_step: 'Open DevTools → Application → Cookies → set SESSIONID to the stolen value → navigate to /dashboard'
  });
});


// ════════════════════════════════════════════════════════
//  HTML TEMPLATES
// ════════════════════════════════════════════════════════

function loginPage(reason) {
  let alert = '';
  if (reason === 'invalid') {
    alert = `<div class="alert alert-error">
      <span class="alert-icon">✕</span>
      <div>
        <strong>Incorrect username or password.</strong>
        <p>Please check your credentials and try again.</p>
      </div>
    </div>`;
  } else if (reason === 'unauthorized') {
    alert = `<div class="alert alert-warn">
      <span class="alert-icon">⚠</span>
      <div><strong>Session expired.</strong> Please sign in again.</div>
    </div>`;
  } else if (reason === 'loggedout') {
    alert = `<div class="alert alert-info">
      <span class="alert-icon">ℹ</span>
      <div><strong>You have been signed out.</strong></div>
    </div>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SecureBank — Sign In</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
${commonStyles()}

.login-wrap {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #0f1923 0%, #1a2942 50%, #0d1f35 100%);
  padding: 24px;
}

.login-card {
  background: #fff;
  border-radius: 16px;
  padding: 48px 40px;
  width: 100%;
  max-width: 420px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.4);
}

.bank-logo {
  text-align: center;
  margin-bottom: 32px;
}

.bank-logo .logo-icon {
  width: 56px;
  height: 56px;
  background: linear-gradient(135deg, #1a56db, #0e3fa5);
  border-radius: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  margin-bottom: 12px;
}

.bank-logo h1 {
  font-size: 22px;
  font-weight: 700;
  color: #0f1923;
  margin: 0 0 4px;
}

.bank-logo p {
  font-size: 13px;
  color: #6b7280;
  margin: 0;
}

.form-group {
  margin-bottom: 18px;
}

.form-group label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 6px;
}

.form-group input {
  width: 100%;
  height: 46px;
  border: 1.5px solid #e5e7eb;
  border-radius: 8px;
  padding: 0 14px;
  font-size: 15px;
  font-family: 'Inter', sans-serif;
  color: #111827;
  outline: none;
  transition: border .15s, box-shadow .15s;
  box-sizing: border-box;
  background: #f9fafb;
}

.form-group input:focus {
  border-color: #1a56db;
  box-shadow: 0 0 0 3px rgba(26,86,219,.12);
  background: #fff;
}

.form-hint {
  font-size: 11px;
  color: #9ca3af;
  margin-top: 4px;
}

.btn-login {
  width: 100%;
  height: 46px;
  background: linear-gradient(135deg, #1a56db, #0e3fa5);
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  font-family: 'Inter', sans-serif;
  cursor: pointer;
  margin-top: 8px;
  transition: opacity .15s, transform .1s;
}

.btn-login:hover { opacity: .92; transform: translateY(-1px); }
.btn-login:active { transform: translateY(0); }

.divider {
  border: none;
  border-top: 1px solid #f3f4f6;
  margin: 24px 0;
}

.demo-creds {
  background: #f0f7ff;
  border: 1px solid #bfdbfe;
  border-radius: 8px;
  padding: 14px 16px;
  font-size: 13px;
  color: #1e40af;
}

.demo-creds strong { display: block; margin-bottom: 6px; color: #1e3a8a; }
.demo-creds code { background: #dbeafe; padding: 2px 6px; border-radius: 4px; font-family: monospace; }

.alert {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 8px;
  margin-bottom: 20px;
  font-size: 13px;
}

.alert-error { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }
.alert-warn  { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; }
.alert-info  { background: #eff6ff; border: 1px solid #bfdbfe; color: #1e40af; }
.alert-icon  { font-size: 16px; flex-shrink: 0; margin-top: 1px; }
.alert p     { margin: 4px 0 0; opacity: .8; }

.edu-badge {
  position: fixed;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(220,38,38,.9);
  color: #fff;
  padding: 6px 18px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: .3px;
  backdrop-filter: blur(8px);
  white-space: nowrap;
  z-index: 999;
}
</style>
</head>
<body>
<div class="edu-badge">⚠ BiTB Attack Simulation — Educational Purposes Only</div>
<div class="login-wrap">
  <div class="login-card">
    <div class="bank-logo">
      <div class="logo-icon">🏦</div>
      <h1>SecureBank</h1>
      <p>Online Banking Portal</p>
    </div>

    ${alert}

    <form method="POST" action="/login">
      <div class="form-group">
        <label for="username">Username</label>
        <input type="text" id="username" name="username" placeholder="Enter your username" autocomplete="username" required>
      </div>
      <div class="form-group">
        <label for="password">Password</label>
        <input type="password" id="password" name="password" placeholder="Enter your password" autocomplete="current-password" required>
        <p class="form-hint">Wrong password = access denied. Correct password = session cookie issued.</p>
      </div>
      <button type="submit" class="btn-login">Sign In</button>
    </form>

    <hr class="divider">

    <div class="demo-creds">
      <strong>🎓 Demo Credentials</strong>
      Username: <code>admin</code> &nbsp; Password: <code>admin123</code><br>
      <span style="margin-top:6px;display:block;">Also try: <code>john</code> / <code>john123</code></span>
    </div>
  </div>
</div>
</body>
</html>`;
}


function dashboardPage(sessionUser, userData) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SecureBank — Dashboard</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
${commonStyles()}

.topbar {
  background: linear-gradient(135deg, #0f1923, #1a2942);
  color: #fff;
  padding: 0 32px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  top: 0;
  z-index: 100;
}

.topbar-logo { font-size: 18px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
.topbar-right { display: flex; align-items: center; gap: 16px; font-size: 14px; }
.topbar-user { color: #93c5fd; font-weight: 500; }
.btn-logout {
  background: rgba(255,255,255,.1);
  color: #fff;
  border: 1px solid rgba(255,255,255,.2);
  padding: 6px 16px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  text-decoration: none;
  font-family: 'Inter', sans-serif;
  cursor: pointer;
  transition: background .15s;
}
.btn-logout:hover { background: rgba(255,255,255,.2); }

.main { max-width: 1100px; margin: 0 auto; padding: 32px 24px; }

.welcome-banner {
  background: linear-gradient(135deg, #1a56db, #0e3fa5);
  color: #fff;
  border-radius: 14px;
  padding: 28px 32px;
  margin-bottom: 28px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.welcome-banner h2 { font-size: 22px; font-weight: 700; margin: 0 0 4px; }
.welcome-banner p  { font-size: 14px; opacity: .8; margin: 0; }
.balance-display   { text-align: right; }
.balance-label     { font-size: 12px; opacity: .7; margin-bottom: 4px; }
.balance-value     { font-size: 32px; font-weight: 700; }

.cards-row { display: grid; grid-template-columns: repeat(3,1fr); gap: 20px; margin-bottom: 28px; }

.info-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 20px 24px;
}
.info-card .card-label { font-size: 12px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: .5px; margin-bottom: 8px; }
.info-card .card-value { font-size: 18px; font-weight: 600; color: #111827; }

/* Session cookie box */
.session-box {
  background: #fff;
  border: 2px solid #fbbf24;
  border-radius: 12px;
  padding: 24px 28px;
  margin-bottom: 28px;
}
.session-box h3 { font-size: 16px; font-weight: 700; color: #92400e; margin: 0 0 16px; display: flex; align-items: center; gap: 8px; }
.session-row { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; font-size: 13px; }
.session-key { font-weight: 600; color: #374151; min-width: 140px; }
.session-val { font-family: monospace; font-size: 12px; background: #fef3c7; padding: 4px 10px; border-radius: 6px; color: #92400e; word-break: break-all; }
.session-val.highlight { background: #fee2e2; color: #991b1b; font-size: 13px; font-weight: 600; }

.hijack-demo {
  background: #fff;
  border: 2px solid #ef4444;
  border-radius: 12px;
  padding: 24px 28px;
  margin-bottom: 28px;
}
.hijack-demo h3 { font-size: 16px; font-weight: 700; color: #991b1b; margin: 0 0 8px; }
.hijack-demo p  { font-size: 13px; color: #4b5563; margin: 0 0 16px; line-height: 1.6; }
.steps { counter-reset: step; }
.step {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
  font-size: 13px;
  color: #374151;
  align-items: flex-start;
}
.step-num {
  width: 24px;
  height: 24px;
  background: #ef4444;
  color: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 11px;
  flex-shrink: 0;
  margin-top: 1px;
}
.step code { background: #f3f4f6; padding: 2px 6px; border-radius: 4px; font-size: 12px; }

.edu-badge {
  position: fixed;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(220,38,38,.9);
  color: #fff;
  padding: 6px 18px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: .3px;
  backdrop-filter: blur(8px);
  white-space: nowrap;
  z-index: 999;
}

@media(max-width:700px){
  .cards-row{grid-template-columns:1fr;}
  .welcome-banner{flex-direction:column;gap:16px;text-align:center;}
  .balance-display{text-align:center;}
}
</style>
</head>
<body>

<div class="edu-badge">⚠ BiTB Attack Simulation — Educational Purposes Only</div>

<nav class="topbar">
  <div class="topbar-logo">🏦 SecureBank</div>
  <div class="topbar-right">
    <span class="topbar-user">👤 ${sessionUser.name}</span>
    <a href="/logout" class="btn-logout">Sign Out</a>
  </div>
</nav>

<div class="main">

  <!-- Welcome -->
  <div class="welcome-banner">
    <div>
      <h2>Welcome back, ${sessionUser.name}!</h2>
      <p>Role: ${sessionUser.role} · Last login: ${new Date(sessionUser.loginAt).toLocaleString()}</p>
    </div>
    <div class="balance-display">
      <div class="balance-label">Available Balance</div>
      <div class="balance-value">${userData.balance}</div>
    </div>
  </div>

  <!-- Account info cards -->
  <div class="cards-row">
    <div class="info-card">
      <div class="card-label">Account Number</div>
      <div class="card-value">${userData.account}</div>
    </div>
    <div class="info-card">
      <div class="card-label">Email</div>
      <div class="card-value" style="font-size:14px">${userData.email}</div>
    </div>
    <div class="info-card">
      <div class="card-label">Access Level</div>
      <div class="card-value">${userData.role}</div>
    </div>
  </div>

  <!-- SESSION COOKIE EXPOSE BOX — the educational centrepiece -->
  <div class="session-box">
    <h3>🍪 Your Active Session Cookie (Visible to Attacker)</h3>
    <div class="session-row">
      <span class="session-key">Cookie Name:</span>
      <span class="session-val">SESSIONID</span>
    </div>
    <div class="session-row">
      <span class="session-key">Session ID:</span>
      <span class="session-val highlight" id="sid">Loading...</span>
    </div>
    <div class="session-row">
      <span class="session-key">Logged in as:</span>
      <span class="session-val">${sessionUser.username}</span>
    </div>
    <div class="session-row">
      <span class="session-key">Login time:</span>
      <span class="session-val">${sessionUser.loginAt}</span>
    </div>
    <div class="session-row">
      <span class="session-key">Expires:</span>
      <span class="session-val">30 minutes from login</span>
    </div>
    <p style="font-size:12px;color:#92400e;margin:12px 0 0;background:#fef9c3;padding:10px 14px;border-radius:8px;">
      ⚠ <strong>This session ID is all an attacker needs.</strong> They don't need your password. They don't need your MFA code.
      If they capture this cookie — via a reverse proxy or network interception — they can log in as you from any device, anywhere.
    </p>
  </div>

  <!-- HIJACK DEMO STEPS -->
  <div class="hijack-demo">
    <h3>🔴 Live Cookie Hijack Demo — Follow These Steps</h3>
    <p>Copy the Session ID above, then open a fresh Incognito window. You will log in as this user with <strong>zero password</strong>:</p>
    <div class="steps">
      <div class="step"><div class="step-num">1</div><div>Copy the Session ID value shown above (the red text)</div></div>
      <div class="step"><div class="step-num">2</div><div>Open a new Incognito / Private window — go to <code>${process.env.SITE_URL || 'this site'}/dashboard</code></div></div>
      <div class="step"><div class="step-num">3</div><div>Open DevTools → <code>Application</code> tab → <code>Cookies</code> → click the site URL</div></div>
      <div class="step"><div class="step-num">4</div><div>Double-click the <code>SESSIONID</code> value and paste the copied Session ID</div></div>
      <div class="step"><div class="step-num">5</div><div>Refresh the page — you are now logged in as <strong>${sessionUser.name}</strong> without any password</div></div>
    </div>
  </div>

</div>

<script>
  // Fetch the session ID from the server and display it
  fetch('/session-info')
    .then(r => r.json())
    .then(d => {
      document.getElementById('sid').textContent = d.session_id;
    });
</script>
</body>
</html>`;
}


function cookieDemoPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cookie Hijack Demo</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
${commonStyles()}
body { background: #0f1923; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
.card { background: #1a2942; border: 1px solid #2d4a6e; border-radius: 16px; padding: 40px; max-width: 560px; width: 100%; color: #e2e8f0; }
h1 { color: #f87171; font-size: 22px; margin: 0 0 8px; }
p { font-size: 14px; color: #94a3b8; line-height: 1.6; margin: 0 0 24px; }
input { width: 100%; height: 46px; background: #0f1923; border: 1.5px solid #2d4a6e; border-radius: 8px; padding: 0 14px; font-size: 14px; color: #e2e8f0; font-family: monospace; outline: none; box-sizing: border-box; }
input:focus { border-color: #3b82f6; }
label { display: block; font-size: 13px; font-weight: 600; color: #94a3b8; margin-bottom: 6px; }
.btn { width: 100%; height: 46px; background: #ef4444; color: #fff; border: none; border-radius: 8px; font-size: 15px; font-weight: 600; cursor: pointer; margin-top: 16px; font-family: 'Inter', sans-serif; }
.result { margin-top: 20px; background: #0f1923; border-radius: 8px; padding: 16px; font-size: 13px; font-family: monospace; color: #4ade80; white-space: pre-wrap; display: none; }
</style>
</head>
<body>
<div class="card">
  <h1>🔴 Cookie Hijack Simulator</h1>
  <p>Paste a stolen session ID below to see what an attacker would do with it. This simulates the final step of a reverse proxy attack.</p>
  <label>Stolen Session ID</label>
  <input type="text" id="stolen" placeholder="Paste session ID here...">
  <button class="btn" onclick="simulate()">Simulate Hijack</button>
  <div class="result" id="result"></div>
</div>
<script>
async function simulate() {
  const sid = document.getElementById('stolen').value.trim();
  if (!sid) return;
  const res = await fetch('/hijack', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ session_id: sid })
  });
  const d = await res.json();
  const el = document.getElementById('result');
  el.style.display = 'block';
  el.textContent = JSON.stringify(d, null, 2);
}
</script>
</body>
</html>`;
}


function commonStyles() {
  return `
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Inter', sans-serif; }
    a { text-decoration: none; }
  `;
}


// ── Start ─────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`SecureBank demo running on http://localhost:${PORT}`);
  console.log(`Login: admin / admin123`);
  console.log(`Dashboard: http://localhost:${PORT}/dashboard`);
  console.log(`Cookie demo: http://localhost:${PORT}/cookie-demo`);
});
