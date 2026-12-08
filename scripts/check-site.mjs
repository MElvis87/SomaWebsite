import {pathToFileURL} from 'node:url';
export async function checkSite(base,fetcher=fetch){
 const url=new URL(base);if(url.protocol!=='https:'&&url.hostname!=='localhost'&&url.hostname!=='127.0.0.1')throw Error('Use HTTPS for a remote site.');
 for(const [route,valid] of [['/api/health',data=>data.ok===true],['/api/site/config?page=index.html',data=>typeof data.settings?.assistantEnabled==='boolean']]){
  const response=await fetcher(new URL(route,url),{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error(route+' returned '+response.status+'; reference '+(response.headers.get('X-Request-ID')||'unavailable'));
  let data;try{data=await response.json();}catch{throw Error(route+' did not return JSON.');}if(!valid(data))throw Error(route+' returned an unexpected response.');
 }
 return true;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{await checkSite(process.env.SOMA_SITE_URL||'https://www.somaorbit.com');console.log('Soma health and site configuration are available.');}catch(error){console.error(error.message);process.exitCode=1;}}
