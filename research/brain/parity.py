"""Same forward pass in numpy from public/brain.json on features dumped by check.mjs: TS and Python must agree."""
import json, os, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); b = json.load(open(os.path.join(H, '..', '..', 'public', 'brain.json'))); d = json.load(open(os.path.join(H, 'data', 'parity.json')))
W = lambda k, i, o: np.array(b[k]).reshape(i, o); n, h = b['dim'], b['hidden']
X = (np.array([x['f'] for x in d]) - b['mean']) / np.array(b['std'])
o = np.maximum(0, np.maximum(0, X @ W('W1', n, h) + b['b1']) @ W('W2', h, h) + b['b2']) @ W('W3', h, 5) + b['b3']
l = o[:, :3] / b['T']; p = np.exp(l - l.max(1, keepdims=True)); p /= p.sum(1, keepdims=True)
print('max |prob diff| TS vs numpy:', np.abs(p - np.array([x['p'] for x in d])).max(), ' max |speed diff| m/s:', np.abs(np.clip(o[:, 3:] * b['vs'], 0, None) - np.array([[x['va'], x['vb']] for x in d])).max())
