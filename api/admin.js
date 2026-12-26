module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const response = await fetch(process.env.APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body || {})
    });
    if (!response.ok) throw new Error(`Apps Script respondió con ${response.status}`);
    const data = await response.json();

    return res.status(200).json(data);
  } catch (err) {
    console.error('[ERROR] admin:', err);
    return res.status(500).json({ status: 'error', message: 'No se pudo conectar con el servidor. Intenta de nuevo.' });
  }
}
