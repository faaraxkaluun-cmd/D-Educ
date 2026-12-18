/* Add to the Vercel game's HTML. It sends no account credentials. */
(() => {
  const allowed = new Set(['https://www.djiboutiai.app', 'https://djiboutiai.app', 'https://edu-portal-djibouti.lovable.app', 'https://id-preview--61b3eab2-4a3a-4e85-b780-442420612183.lovable.app']);
  let target = null;
  let missionId = null;
  window.addEventListener('message', event => {
    if (!allowed.has(event.origin) || event.source !== window.parent || event.data?.type !== 'djibeduc:init' || !/^[a-z0-9-]{2,80}$/.test(event.data.missionId)) return;
    target = event.origin;
    missionId = event.data.missionId;
    window.parent.postMessage({ type: 'djibeduc:ready', missionId }, target);
  });
  window.djibeducResult = ({ score, attempts = 1, status = 'completed' }) => {
    if (!target || !missionId || !Number.isFinite(score) || score < 0 || score > 1000000 || !Number.isInteger(attempts) || attempts < 1 || attempts > 10000 || !['completed','in_progress'].includes(status)) return;
    window.parent.postMessage({ type: 'djibeduc:result', missionId, score, attempts, status, completedAt: new Date().toISOString() }, target);
  };
})();
