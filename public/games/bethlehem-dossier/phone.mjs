// LAN join pages only. A burst of QR scans should not load the entire
// arcade shelf, its board styles and the QR generator on every phone.
// Fetch the shared services in pairs to limit concurrent HTTP/1 requests.
const app = document.getElementById('app');

async function startPhone() {
  const [{ mountDossier }, { createRoomClient }] = await Promise.all([
    import('./index.mjs'), import('/room-client.mjs'),
  ]);
  const [{ readTransportConfig, subscribeRoom }, { audio }] = await Promise.all([
    import('/transport.mjs?v=6'), import('/audio.js?v=5'),
  ]);
  const transport = readTransportConfig();
  if (transport.mode !== 'lan') throw new Error('A local host is required.');
  const code = (new URLSearchParams(location.search).get('code') || '').trim().toUpperCase();
  const dispose = mountDossier(app, {
    mode: 'join', code, joinOrigin: transport.joinOrigin, subscribeRoom, createRoomClient, audio,
  });
  window.addEventListener('pagehide', dispose, { once: true });
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
}

startPhone().catch(() => {
  app.innerHTML = '<main role="alert">Could not open the dossier. <a href="">Try again</a> or <a href="/#party">return to the shelf</a>.</main>';
});
