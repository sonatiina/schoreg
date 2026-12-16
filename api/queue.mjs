import { timingSafeEqual } from 'node:crypto';
const headers = {'Cache-Control':'no-store, private, max-age=0','Content-Type':'application/json; charset=utf-8','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const reply = (data,status=200) => new Response(JSON.stringify(data),{status,headers});
function same(a,b) {
  if (typeof a!=='string'||typeof b!=='string') return false;
  const x=Buffer.from(a), y=Buffer.from(b);
  return x.length===y.length && timingSafeEqual(x,y);
}
export default {
  async fetch(request) {
    if(request.method!=='POST') return reply({error:'POST required'},405);
    const token=process.env.SCHOQUEUE_VOLUNTEER_TOKEN, key=process.env.SCHOQUEUE_API_KEY, url=process.env.SCHOQUEUE_SCRIPT_URL;
    // Report only variable names and problem types, never their values.
    const issues = [
      [ 'SCHOQUEUE_VOLUNTEER_TOKEN', token, 32 ],
      [ 'SCHOQUEUE_API_KEY', key, 32 ],
      [ 'SCHOQUEUE_SCRIPT_URL', url, 1 ]
    ].flatMap(([name,value,min]) => {
      if (!value || !value.trim()) return [name+' is missing'];
      if (value.trim().length<min) return [name+' is too short (minimum '+min+' characters)'];
      if (value!==value.trim()) return [name+' has leading or trailing whitespace'];
      return [];
    });
    if (issues.length) return reply({error:'Queue configuration: '+issues.join('; ')+'. Check Vercel Production environment variables and redeploy.'},503);
    try {
      const body=await request.json();
      // Public requests always get aggregates for the current session only.
      // Even a caller who supplies a historical session or token cannot obtain
      // names from the public response branch.
      const publicView=body?.public===true;
      if(!publicView&&!same(body?.token,token)) return reply({error:'Invalid volunteer link.'},401);
      const session=!publicView&&typeof body.session==='string'&&/^\d{1,8}$/.test(body.session)?body.session:'';
      const endpoint=new URL(url);
      if(endpoint.protocol!=='https:'||endpoint.hostname!=='script.google.com'||!endpoint.pathname.endsWith('/exec')) return reply({error:'Invalid Google deployment configuration.'},503);
      const upstream=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,session}),redirect:'follow',cache:'no-store',signal:AbortSignal.timeout(25000)});
      if(!upstream.ok) return reply({error:'Google Sheets is unavailable.'},502);
      let data;
      try { data=await upstream.json(); }
      catch { return reply({error:'Google Apps Script returned a non-JSON response. Check its deployment access.'},502); }
      if(!data.ok) return reply({error:'Google Sheet connection failed. Check the Apps Script settings.'},502);
      const breakout = Array.isArray(data.breakout) ? data.breakout.length : 0;
      const officerKeys = ['tin', 'michelle', 'la', 'raine'];
      const officerEntries = officerKeys.map(key => [key, data.breakoutByOfficer?.[key]]);
      const validCounts = officerEntries.every(([, count]) => Number.isSafeInteger(count) && count >= 0 && count <= breakout);
      const breakoutByOfficer = validCounts ? Object.fromEntries(officerEntries) : null;
      if(publicView) {
        const main=Array.isArray(data.main)?data.main.length:0;
        // Deliberately return only aggregate counts — no rows, names, queue
        // numbers or historical sessions are sent to public browsers.
        return reply({waiting:main+breakout,mainWaiting:main,breakoutWaiting:breakout,breakoutByOfficer,sessionActive:!!data.session,updatedAt:data.updatedAt});
      }
      return reply({sessions:data.sessions,session:data.session,serving:data.serving,main:data.main,breakout:data.breakout,breakoutByOfficer,updatedAt:data.updatedAt});
    } catch (err) {
      if (err?.name==='TimeoutError'||err?.name==='AbortError') return reply({error:'Google Sheets timed out while refreshing. Will retry.'},504);
      return reply({error:'Could not reach Google Apps Script. Will retry.'},502);
    }
  }
};
