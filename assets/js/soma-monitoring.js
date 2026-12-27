/* Best-effort diagnostics. Fixed event names only; no page URLs or error text. */
(function(){'use strict';var sent=new Set(),send=window.fetch.bind(window);
function report(event){if(sent.has(event)||sent.size>=4)return;sent.add(event);send('/api/site/diagnostics',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:event}),signal:AbortSignal.timeout(5000)}).catch(function(){});}
window.SomaDiagnostics={report:report};
window.fetch=function(input,options){var path='';try{var u=new URL(typeof input==='string'?input:input.url,location.href);if(u.origin===location.origin)path=u.pathname;}catch{}
var watched=/^\/api\//.test(path)&&path!=='/api/site/diagnostics',upload=/^\/api\/admin\/(content|ads)\/upload$/.test(path);
return send(input,options).then(function(r){if(watched&&(r.status>=500||(upload&&!r.ok)))report(upload?'upload_failure':'backend_failure');return r;},function(e){if(watched&&e.name!=='AbortError')report(upload?'upload_failure':'backend_failure');throw e;});};
window.addEventListener('error',function(){report('client_failure');});
window.addEventListener('unhandledrejection',function(){report('client_failure');});
}());
