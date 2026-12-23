# Small sculpting library. A shape is a function that gives the distance from any point to its surface.
# Shapes can be melted together, cut and folded, then turned into a mesh. Axes are those of the game:
# x right, y up, front is minus z.
import numpy as np
F = np.float32
def v(*a): return np.array(a, F)
def length(p): return np.sqrt(np.einsum("ij,ij->i", p, p))
def norm(a): a = np.asarray(a, F); return a / max(1e-9, float(np.sqrt((a * a).sum())))
def clamp(x, a=0.0, b=1.0): return np.minimum(np.maximum(x, a), b)
def smooth(x, a, b): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25
def smax(a, b, k): return -smin(-a, -b, k)
def melt(k, *ds):
    d = ds[0]
    for e in ds[1:]: d = smin(d, e, k)
    return d

def ball(p, c, r): return length(p - v(*c)) - r
def egg(p, c, r, rot=None):
    q = p - v(*c)
    if rot is not None: q = q @ rot
    r = v(*r); a = length(q / r); b = length(q / (r * r))
    return a * (a - 1) / np.maximum(b, 1e-6)
def limb(p, a, b, ra, rb):
    a, b = v(*a), v(*b); ab = b - a; t = clamp((p - a) @ ab / float(ab @ ab))
    return length(p - a - t[:, None] * ab) - (ra + (rb - ra) * t)
def path(p, pts, rs, k=0.0):
    d = None
    for i in range(len(pts) - 1):
        e = limb(p, pts[i], pts[i + 1], rs[i], rs[i + 1]); d = e if d is None else (smin(d, e, k) if k else np.minimum(d, e))
    return d
def curve(a, m, b, n=6):
    a, m, b = v(*a), v(*m), v(*b); return [ (1 - t) ** 2 * a + 2 * t * (1 - t) * m + t * t * b for t in np.linspace(0, 1, n) ]
def slab(p, c, h, r=0.0, rot=None):
    q = p - v(*c)
    if rot is not None: q = q @ rot
    q = np.abs(q) - (v(*h) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(1), 0) - r
def ring(p, c, R, r, axis=1, sx=1.0, sz=1.0):
    q = p - v(*c); o = [ i for i in range(3) if i != axis ]
    d = np.sqrt((q[:, o[0]] / sx) ** 2 + (q[:, o[1]] / sz) ** 2) - R
    return np.sqrt((d * min(sx, sz)) ** 2 + q[:, axis] ** 2) - r
def rot(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return (np.array([[ cz, -sz, 0 ], [ sz, cz, 0 ], [ 0, 0, 1 ]]) @ np.array([[ cy, 0, sy ], [ 0, 1, 0 ], [ -sy, 0, cy ]]) @ np.array([[ 1, 0, 0 ], [ 0, cx, -sx ], [ 0, sx, cx ]])).astype(F)
# A body of rounded slices: rows of [ y, half width, half depth, z shift ]. pw above 2 makes the slice squarer.
def loft(p, rows, pw=2.3):
    rows = np.array(rows, F); y = p[:, 1]
    from_ = lambda i: np.interp(y, rows[:, 0], rows[:, i])
    w, d, z = from_(1), from_(2), from_(3)
    a = (np.abs(p[:, 0] / w) ** pw + np.abs((p[:, 2] - z) / d) ** pw) ** (1 / pw)
    side = (a - 1) * np.minimum(w, d)
    return smax(side, np.maximum(rows[0, 0] - y, y - rows[-1, 0]), 0.012)

# Repeatable soft noise.
def noise(p, f, seed=0):
    r = np.random.RandomState(seed); out = 0
    for i in range(5):
        d = r.normal(size=3); d /= np.linalg.norm(d); out = out + np.sin(p @ (d * f * (0.7 + 0.25 * i)).astype(F) + F(r.uniform(0, 6.3)))
    return out / 5
def crease(x): return 1 - np.abs(np.sin(x)) ** 0.7      # sharp valleys, soft hills

def gradient(f, p, e):
    k = [ v(1, -1, -1), v(-1, -1, 1), v(-1, 1, -1), v(1, 1, 1) ]
    g = sum(s * f(p + s * F(e))[:, None] for s in k)
    return g / np.maximum(length(g), 1e-9)[:, None]

def mesh(f, lo, hi, h):
    """Surface nets. Works in blocks and skips the empty ones."""
    lo, hi = v(*lo), v(*hi); n = np.ceil((hi - lo) / h).astype(int) + 1; B = 8
    n = ((n + B - 1) // B) * B + 1
    val = np.full(n, 9, F); nb = (n - 1) // B
    c = np.stack(np.meshgrid(*[ (np.arange(k) + 0.5) * B * h for k in nb ], indexing="ij"), -1).reshape(-1, 3).astype(F) + lo
    fc = f(c); near = np.abs(fc) < B * h * 1.5
    idx = np.stack(np.meshgrid(*[ np.arange(k) for k in nb ], indexing="ij"), -1).reshape(-1, 3)
    for (i, j, k), s in zip(idx[~near], fc[~near]):
        if s < 0: val[i * B:i * B + B + 1, j * B:j * B + B + 1, k * B:k * B + B + 1] = -9
    off = np.stack(np.meshgrid(*[ np.arange(B + 1) ] * 3, indexing="ij"), -1).reshape(-1, 3)
    todo = idx[near]
    for a in range(0, len(todo), 400):
        t = todo[a:a + 400]; g = (t[:, None] * B + off[None]).reshape(-1, 3)
        val[g[:, 0], g[:, 1], g[:, 2]] = f(g.astype(F) * F(h) + lo)
    s = val < 0; cells = np.zeros(n - 1, bool); C = [ s[a:n[0] - 1 + a, b:n[1] - 1 + b, d:n[2] - 1 + d] for a in (0, 1) for b in (0, 1) for d in (0, 1) ]
    al, an = C[0].copy(), C[0].copy()
    for q in C[1:]: al &= q; an |= q
    cells = an & ~al; ids = np.full(n - 1, -1, int); w = np.argwhere(cells); ids[cells] = np.arange(len(w))
    P = np.zeros((len(w), 3)); cnt = np.zeros(len(w)); cor = [ (a, b, d) for a in (0, 1) for b in (0, 1) for d in (0, 1) ]
    for a in range(8):
        for b in range(a + 1, 8):
            ca, cb = np.array(cor[a]), np.array(cor[b])
            if np.abs(ca - cb).sum() != 1: continue
            va = val[tuple((w + ca).T)]; vb = val[tuple((w + cb).T)]; x = (va < 0) != (vb < 0)
            t = va / np.where(x, va - vb, 1); P[x] += (ca + (cb - ca) * t[:, None])[x]; cnt[x] += 1
    P = ((w + P / cnt[:, None]) * h + lo).astype(F); quads = []
    for ax in range(3):
        o = [ i for i in range(3) if i != ax ]; sl = [ slice(1, n[i] - 1) for i in range(3) ]; sl[ax] = slice(0, n[ax] - 1)
        s0 = s[tuple(sl)]; sl2 = list(sl); sl2[ax] = slice(1, n[ax]); s1 = s[tuple(sl2)]
        e = np.argwhere(s0 != s1); e[:, o[0]] += 1; e[:, o[1]] += 1
        inside = s[tuple(e.T)]
        def cid(d0, d1): q = e.copy(); q[:, o[0]] += d0; q[:, o[1]] += d1; return ids[tuple(q.T)]
        q = np.stack([ cid(-1, -1), cid(0, -1), cid(0, 0), cid(-1, 0) ], 1)
        flip = inside if ax != 1 else ~inside
        q[~flip] = q[~flip][:, ::-1]; quads.append(q)
    return P, np.concatenate(quads)

def settle(f, P, e, times=2):
    for _ in range(times):
        d = f(P); g = gradient(f, P, e); P = P - g * np.clip(d, -e * 4, e * 4)[:, None]
    return P

def thin(P, Q, faces):
    """Fewer triangles, with Blender's decimate."""
    import bpy
    me = bpy.data.meshes.new("t"); me.from_pydata(P.tolist(), [], Q.tolist()); ob = bpy.data.objects.new("t", me); bpy.context.collection.objects.link(ob)
    total = sum(len(q.vertices) - 2 for q in me.polygons)
    m = ob.modifiers.new("d", "DECIMATE"); m.ratio = min(1, faces / max(1, total)); m.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); r = ev.to_mesh(); r.calc_loop_triangles()
    P2 = np.array([ x.co[:] for x in r.vertices ], F); T = np.array([ t.vertices[:] for t in r.loop_triangles ], int)
    ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return P2, T

def carve(f, lo, hi, h, faces):
    """Shape to a finished piece: points, normals, triangles."""
    P, Q = mesh(f, lo, hi, h); P, T = thin(P, Q, faces); P = settle(f, P, h * 0.4)
    N = gradient(f, P, h * 0.6)
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; fn = np.cross(b - a, c - a); bad = np.einsum("ij,ij->i", fn, N[T[:, 0]] + N[T[:, 1]] + N[T[:, 2]]) < 0
    T[bad] = T[bad][:, ::-1]
    return P, N, T

def shade(f, P, N, steps, power=1.0):
    """How open to the sky a point is, from the shape itself. 1 is open."""
    o = 0; w = 1.0; tot = 0
    for h in steps:
        o = o + w * clamp((h - f(P + N * F(h))) / h); tot += w; w *= 0.75
    return clamp(1 - power * o / tot, 0.15, 1)
