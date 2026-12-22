const knownHosts = new Set(['fcm.googleapis.com','android.googleapis.com','web.push.apple.com','updates.push.services.mozilla.com']);
const knownSuffixes = ['.push.apple.com','.notify.windows.com','.push.services.mozilla.com'];
const keyPattern = /^[A-Za-z0-9_-]+$/;
export const validDeviceId = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function validSubscription(input) {
  if(!input || typeof input.endpoint!=='string' || input.endpoint.length>2048) return false;
  try {
    const u=new URL(input.endpoint);
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||(!knownHosts.has(u.hostname)&&!knownSuffixes.some(s=>u.hostname.endsWith(s))))return false;
    const p=input.keys?.p256dh,a=input.keys?.auth;
    return typeof p==='string' && typeof a==='string' && p.length===87 && a.length===22 && p.startsWith('B') && keyPattern.test(p) && keyPattern.test(a);
  } catch { return false; }
}
export function eligibleTest(row, nowMs) {
  const scheduled=Date.parse(row.test_due_at||'');
  const requested=Date.parse(row.test_requested_at||'');
  return row.enabled===true && row.test_status==='queued' && Number.isFinite(scheduled)&&Number.isFinite(requested)&&
    scheduled<=nowMs && scheduled>=nowMs-5*60_000 && requested<=scheduled && scheduled-requested<=3*60_000;
}
