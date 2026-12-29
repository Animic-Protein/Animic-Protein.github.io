import {runSuite} from './assaigs.mjs';
const m=new Map();
const storage={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
const report=await runSuite(storage);
for(const r of report)console.log(r.pass?'OK':'FAIL',r.name,r.error??'');
const failed=report.filter(r=>!r.pass);
console.log(JSON.stringify({runtime:process.version,storage:'simulated Map (not browser)',passed:report.length-failed.length,total:report.length,failed:failed.length}));
if(failed.length)process.exitCode=1;
