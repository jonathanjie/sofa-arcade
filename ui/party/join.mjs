// QR links go straight to the same party controller, with no collection,
// board engine, QR encoder or TV sound system to start on each phone.
import { mountParty } from './index.mjs';

window.addEventListener('popstate', () => location.reload());
mountParty(document.getElementById('app'), {
  params: new URLSearchParams(location.search),
  joinOrigin: location.origin,
});
