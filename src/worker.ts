import { find, film, starts } from './infer3d.ts'
onmessage = ev => { const { job, e, story } = ev.data; if (job === 'starts') return postMessage({ out: starts(e) })
  const f = find(e, story, 1, 300, 6, (k, sims, rest) => postMessage({ live: { k, sims, rest } })); postMessage({ out: { ...f, film: f.misfit < 90 ? film(f.best, e) : null } }) }
