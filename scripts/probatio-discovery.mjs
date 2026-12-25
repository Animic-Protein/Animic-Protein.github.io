// PA-02: bounded discovery over evidence, not an authenticated executor.
// Only proposes declarative cache additions; no filesystem/network effects.
const LIMIT = 4;
const safePath = p => typeof p === 'string' &&
  /^(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\/?$/.test(p) &&
  !p.split('/').some(s => s === '..' || s === '.');

export function cacheManifest(sw) {
  const versions = [...sw.matchAll(/const CACHE = 'codex-viu-canonical-v(\d+)';/g)];
  const arrays = [...sw.matchAll(/(?:const ASSETS = \[([\s\S]*?)\];|ASSETS\.push\(([\s\S]*?)\);)/g)];
  if (versions.length !== 1 || arrays.length === 0 || !arrays[0][1] ||
      !Number.isSafeInteger(Number(versions[0][1])) || Number(versions[0][1]) >= Number.MAX_SAFE_INTEGER)
    throw Error('unsupported-cache-grammar');
  const assets = arrays.flatMap(m => {
    const raw = m[1] ?? m[2], tokens = [...raw.matchAll(/'\.\/([^']*)'/g)];
    if (raw.replace(/'\.\/[^']*'/g, '').replace(/[\s,]/g, '') !== '')
      throw Error('unsupported-asset-grammar');
    return tokens.map(x => x[1]);
  });
  return {version:Number(versions[0][1]),assets};
}

export function discover({homepage,sw,publicIndex}) {
  const quiet = reason => ({decision:'QUIES',reason,candidates:[],realExecutorEnabled:false});
  try {
    const {version,assets} = cacheManifest(sw);
    const tree = new Map(publicIndex.map(x=>[x.path,x.type]));
    const allRefs = [...homepage.matchAll(/(?:href|src)=["']([^"']+)["']/g)]
      .map(m=>m[1]).filter(x=>!x.startsWith('#')&&!/^(https?:|data:|mailto:|tel:)/.test(x))
      .map(x=>x.split(/[?#]/,1)[0].replace(/^\.\//,'')).filter(Boolean);
    if (allRefs.some(p=>!safePath(p))) return quiet('unsupported-homepage-route');
    const missing = [...new Set(allRefs)].filter(p=>p!=='sw.js'&&!assets.includes(p)).sort();
    if (!missing.length) return quiet('no-observed-gap');
    const targets = new Set();
    for (const p of missing) {
      if (p.endsWith('/')) {
        if(tree.get(p.slice(0,-1))!=='tree'||tree.get(p+'index.html')!=='blob')
          return quiet('missing-public-index-evidence');
        targets.add(p);
        if (!assets.includes(p+'index.html')) targets.add(p+'index.html');
      } else {
        if(tree.get(p)!=='blob')return quiet('missing-public-file-evidence');
        targets.add(p);
      }
    }
    const paths = [...targets].sort();
    if (paths.length > LIMIT) return quiet('search-budget-exceeded');
    // Enumerate the finite hypotheses over evidence-derived targets: every
    // nonempty subset, with and without a cache generation change.
    const candidates=[];
    for (let mask=1;mask<(1<<paths.length);mask++) {
      const add=paths.filter((_,i)=>Boolean(mask&(1<<i)));
      for(const bump of [0,1]) candidates.push({id:'c'+mask+'-v'+bump,
        add,version:version+bump,operation:'append-public-cache-assets'});
    }
    return {decision:'PROPOSE',missing,targets:paths,candidates,realExecutorEnabled:false};
  } catch {return quiet('unsupported-or-incomplete-evidence');}
}
