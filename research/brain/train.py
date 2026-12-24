"""Train Dent's brain: a small numpy MLP that reads the evidence features and guesses who was stopped and how fast each car was going.
python research/brain/train.py   (reads research/brain/data/, writes public/brain.json or $OUT, prints test metrics)
python research/brain/train.py check   (compares the hand-written gradients with finite differences, no data needed)
Split is by crash (group id): every mirrored/swapped copy of a crash lands on the same side. Test = 20% of crashes, never trained on.
Validation (10% of the rest) picks the best epoch and the softmax temperature."""
import json, os, sys, time
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
VW = 0.5; VS = 10.0  # speed loss weight, speed scale m/s

def forward(z, P):
    h1 = np.maximum(0, z @ P['W1'] + P['b1']); h2 = np.maximum(0, h1 @ P['W2'] + P['b2']); return h1, h2, h2 @ P['W3'] + P['b3']
def softmax(l, T=1.0):
    l = l / T; l = l - l.max(1, keepdims=True); e = np.exp(l); return e / e.sum(1, keepdims=True)
def gradients(z, y, v, P):   # of mean cross entropy + VW * mean squared speed error
    n = len(y); h1, h2, o = forward(z, P); p = softmax(o[:, :3])
    g = np.zeros_like(o); g[:, :3] = p; g[np.arange(n), y] -= 1; g[:, :3] /= n
    g[:, 3:] = VW * 2 * (o[:, 3:] - v) / n / 2
    G = {'W3': h2.T @ g, 'b3': g.sum(0)}; d2 = (g @ P['W3'].T) * (h2 > 0)
    G['W2'] = h1.T @ d2; G['b2'] = d2.sum(0); d1 = (d2 @ P['W2'].T) * (h1 > 0)
    G['W1'] = z.T @ d1; G['b1'] = d1.sum(0); return G
if sys.argv[1:] == ['check']:
    r = np.random.default_rng(1); n = 16; z, y, v = r.normal(size=(n, 9)), r.integers(0, 3, n), r.normal(size=(n, 2))
    P = {'W1': r.normal(size=(9, 7)), 'b1': r.normal(size=7), 'W2': r.normal(size=(7, 7)), 'b2': r.normal(size=7), 'W3': r.normal(size=(7, 5)), 'b3': r.normal(size=5)}
    def loss(): o = forward(z, P)[2]; return -np.log(softmax(o[:, :3])[np.arange(n), y]).mean() + VW * ((o[:, 3:] - v) ** 2).mean()
    G = gradients(z, y, v, P); worst = 0
    for k in P:
        for i in np.ndindex(P[k].shape):
            old = P[k][i]; P[k][i] = old + 1e-6; up = loss(); P[k][i] = old - 1e-6; down = loss(); P[k][i] = old
            worst = max(worst, abs((up - down) / 2e-6 - G[k][i]))
    print(f'largest gradient error {worst:.1e}'); assert worst < 1e-6; sys.exit()

meta = json.load(open(os.path.join(HERE, 'data', 'meta.json')))
D = np.fromfile(os.path.join(HERE, 'data', 'rows.f32'), dtype=np.float32).reshape(-1, 5 + meta['dim'])
grp, story, V, variant, X = D[:, 0].astype(np.int64), D[:, 1].astype(np.int64), D[:, 2:4].astype(np.float64), D[:, 4].astype(np.int64), D[:, 5:]  # float32 view, saves RAM
H = int(os.environ.get('H', 128)); EPOCHS = int(os.environ.get('EPOCHS', 40)); LR = float(os.environ.get('LR', 2e-3))

u = (grp * 2654435761 % 2**32) / 2**32            # fixed hash of the crash id: same split every run
test, val = u < 0.2, (u >= 0.2) & (u < 0.28)
train = ~test & ~val
print(f'data gen {meta["seconds"]:.0f} s for {meta["sims"]} sims | rows {len(X)} crashes {meta["crashes"]} dim {X.shape[1]} | train rows {train.sum()} val {val.sum()} test {test.sum()} (test crashes {(test & (variant == 0)).sum()})')
mu, sd = X[train].mean(0, dtype=np.float64), X[train].std(0, dtype=np.float64) + 1e-6
X -= mu.astype(np.float32); X /= sd.astype(np.float32); Z = X   # normalised in place

rng = np.random.default_rng(0)
def init(i, o): return rng.normal(0, np.sqrt(2 / i), (i, o)), np.zeros(o)
P = dict(zip(['W1', 'b1'], init(X.shape[1], H))); P.update(zip(['W2', 'b2'], init(H, H))); P.update(zip(['W3', 'b3'], init(H, 5)))
P['W3'] *= .1
M = {k: np.zeros_like(v) for k, v in P.items()}; S = {k: np.zeros_like(v) for k, v in P.items()}

def evaluate(idx, P, T=1.0):
    _, _, o = forward(Z[idx], P); p = softmax(o[:, :3], T); y = story[idx]
    ce = -np.log(p[np.arange(len(y)), y] + 1e-12).mean(); return ce, (p.argmax(1) == y).mean(), p, o[:, 3:] * VS

ti = np.where(train)[0]; vi = np.where(val)[0]; B = 512; step = 0; best = (1e9, None); t0 = time.time()
for ep in range(EPOCHS):
    rng.shuffle(ti); lr = LR * 0.5 * (1 + np.cos(np.pi * ep / EPOCHS))
    for s in range(0, len(ti), B):
        j = ti[s:s + B]; G = gradients(Z[j], story[j], V[j] / VS, P); step += 1
        for k in P:
            if k[0] == 'W': G[k] += 1e-5 * P[k]
            M[k] = .9 * M[k] + .1 * G[k]; S[k] = .999 * S[k] + .001 * G[k] ** 2
            P[k] -= lr * (M[k] / (1 - .9 ** step)) / (np.sqrt(S[k] / (1 - .999 ** step)) + 1e-8)
    ce, acc, _, vv = evaluate(vi, P); mae = np.abs(vv - V[vi]).mean() * 3.6
    if ce < best[0]: best = (ce, {k: v.copy() for k, v in P.items()}, ep)
    print(f'epoch {ep:2d}  val loss {ce:.4f}  val acc {acc:.4f}  val speed MAE {mae:.2f} km/h  ({time.time() - t0:.0f} s)', flush=True)
P = best[1]; print('best epoch', best[2])

# temperature on validation only
Ts = np.linspace(.6, 2, 57); T = Ts[np.argmin([evaluate(vi, P, t)[0] for t in Ts])]; print(f'temperature {T:.3f}')

# ---- test: originals only (variant 0), so each crash counts once ----
te = np.where(test & (variant == 0))[0]
ce, acc, p, vv = evaluate(te, P, T); y = story[te]; pred = p.argmax(1); names = ['A stopped', 'B stopped', 'both moving']
print(f'\nTEST crashes {len(te)}  story accuracy {acc:.4f}  log loss {ce:.4f}')
cm = np.zeros((3, 3), int)
for a, b in zip(y, pred): cm[a, b] += 1
print('confusion (rows = truth, cols = guess):', names)
for i in range(3): print(f'  {names[i]:12s}', cm[i].tolist())
conf = p.max(1); print('calibration (5 bins of top probability): bin  n  mean prob  observed accuracy')
cal = []
for lo in [.2, .36, .52, .68, .84]:
    m = (conf >= lo) & (conf < lo + .16 + (1e-9 if lo == .84 else 0))
    if m.sum(): cal.append([lo, lo + .16, int(m.sum()), float(conf[m].mean()), float((pred[m] == y[m]).mean())]); print(f'  [{lo:.2f},{lo + .16:.2f})  {m.sum():5d}  {conf[m].mean():.3f}  {(pred[m] == y[m]).mean():.3f}')
for th in [.8, .9]:
    m = conf > th; print(f'confident (max prob > {th}): share {m.mean():.3f}, accuracy {(pred[m] == y[m]).mean():.4f}')
err = np.abs(vv - V[te]) * 3.6; vk = np.clip(vv, 0, None) * 3.6
print(f'speed MAE: A {err[:, 0].mean():.2f} km/h, B {err[:, 1].mean():.2f} km/h, both {err.mean():.2f} km/h (median {np.median(err):.2f})')
mv = V[te] > 1.5
print(f'speed MAE on moving cars only: {err[mv].mean():.2f} km/h; on stopped cars: {err[~mv].mean():.2f} km/h')
base = np.abs(V[te] - V[train].mean(0)) * 3.6; print(f'baseline (always guess the mean speed): {base.mean():.2f} km/h')

r = lambda a: [float(f'{x:.4g}') for x in np.asarray(a).ravel()]
out = {'v': 1, 'dim': int(X.shape[1]), 'hidden': H, 'T': float(f'{T:.4g}'), 'vs': VS, 'mean': r(mu), 'std': r(sd),
       'W1': r(P['W1']), 'b1': r(P['b1']), 'W2': r(P['W2']), 'b2': r(P['b2']), 'W3': r(P['W3']), 'b3': r(P['b3']),
       'test': {'crashes': int(len(te)), 'accuracy': round(float(acc), 4), 'confusion': cm.tolist(), 'calibration': cal,
                'confident80': {'share': round(float((conf > .8).mean()), 4), 'accuracy': round(float((pred[conf > .8] == y[conf > .8]).mean()), 4)},
                'speedMAEkmh': round(float(err.mean()), 2)}, 'data': {'crashes': meta['crashes'], 'rows': meta['rows']}}
dst = os.environ.get('OUT', os.path.join(ROOT, 'public', 'brain.json')); js = json.dumps(out, separators=(',', ':')); open(dst, 'w').write(js)
print(f'wrote {dst} {len(js) / 1024:.0f} KB')
np.save(os.path.join(HERE, 'data', 'test_check.npy'), np.c_[te[:20], p[:20], vv[:20]])
