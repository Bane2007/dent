import { find, film, starts } from './infer3d.ts'
onmessage = ev => { const { id, job, e, story } = ev.data; if (job === 'starts') return postMessage({ id, out: starts(e) })
  const f = find(e, story, 1, 650, 9, (k, sims, rest) => postMessage({ id, live: { k, sims, rest } })); postMessage({ id, out: { ...f, film: f.misfit < 90 ? film(f.best, e) : null } }) }
