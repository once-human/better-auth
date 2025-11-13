const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { Pool } = require('pg');
const admin = require('firebase-admin');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const {
  PORT = 8080,
  PG_CONNECTION_STRING,
  FIREBASE_SERVICE_ACCOUNT
} = process.env;

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(FIREBASE_SERVICE_ACCOUNT)),
});

const pgPool = new Pool({
  connectionString: PG_CONNECTION_STRING,
  max: 4
});

function getBearer(req) {
  const h = req.headers.authorization;
  if (!h) return null;
  return h.replace("Bearer ", "");
}

app.get('/health', (_, res) => res.json({ ok: true }));

app.post('/profile_upsert', async (req, res) => {
  try {
    const token = getBearer(req);
    const decoded = await admin.auth().verifyIdToken(token);

    const sql = "select * from upsert_user_from_claims($1,$2,$3,$4,$5,$6)";
    const params = [
      decoded.uid,
      decoded.email || null,
      req.body.display_name || decoded.name || null,
      decoded.email_verified || false,
      decoded.phone_number || null,
      new Date(decoded.auth_time * 1000).toISOString()
    ];

    const result = await pgPool.query(sql, params);
    return res.json({ ok: true, user: result.rows[0] });

  } catch (e) {
    return res.status(500).json({ ok: false, error: e.toString() });
  }
});

app.listen(PORT, () => console.log("Backend running on", PORT));
