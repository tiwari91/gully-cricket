# Writes a compact .glb: 16-bit positions, 8-bit normals, colours and weights. Colours are stored as sRGB (see js/art/models.js).
import json, struct
import numpy as np
class Glb:
    def __init__(self): self.j = { "asset": { "version": "2.0", "generator": "gully-cricket tools" }, "extensionsUsed": [ "KHR_mesh_quantization" ], "extensionsRequired": [ "KHR_mesh_quantization" ], "scene": 0, "scenes": [ { "nodes": [] } ], "nodes": [], "meshes": [], "accessors": [], "bufferViews": [], "buffers": [ {} ] }; self.b = bytearray()
    def view(self, data, target=None, stride=None):
        while len(self.b) % 4: self.b.append(0)
        w = { "buffer": 0, "byteOffset": len(self.b), "byteLength": len(data) }
        if target: w["target"] = target
        if stride: w["byteStride"] = stride
        self.b += data; self.j["bufferViews"].append(w); return len(self.j["bufferViews"]) - 1
    def acc(self, a, ctype, kind, normalized=False, target=34962, minmax=False):
        a = np.asarray(a); n = len(a); size = a.dtype.itemsize * (a.shape[1] if a.ndim > 1 else 1); pad = (4 - size % 4) % 4 if target == 34962 else 0
        raw = a.tobytes() if not pad else np.concatenate([ a.view(np.uint8).reshape(n, -1), np.zeros((n, pad), np.uint8) ], 1).tobytes()
        o = { "bufferView": self.view(raw, target, size + pad if target == 34962 else None), "componentType": ctype, "count": n, "type": kind }
        if normalized: o["normalized"] = True
        if minmax: o["min"] = a.min(0).tolist(); o["max"] = a.max(0).tolist()
        self.j["accessors"].append(o); return len(self.j["accessors"]) - 1
    def sparse(self, a):
        """A morph target: only the points that move are written."""
        i = np.nonzero(np.any(a != 0, 1))[0]; n = len(a); o = { "componentType": 5122, "normalized": True, "count": n, "type": "VEC3", "min": a.min(0).tolist(), "max": a.max(0).tolist() }
        if len(i) == 0: i = np.array([ 0 ])
        d = a[i]; o["sparse"] = { "count": len(i), "indices": { "bufferView": self.view(i.astype(np.uint16).tobytes()), "componentType": 5123 }, "values": { "bufferView": self.view(d.astype(np.int16).tobytes()), "componentType": 5122 } }
        self.j["accessors"].append(o); return len(self.j["accessors"]) - 1
    def mesh(self, name, P, N, T, C=None, joints=None, weights=None, uv=None, morphs=None, extras=None):
        P = np.asarray(P, np.float64); lo, hi = P.min(0), P.max(0); mid = (lo + hi) / 2; s = float((hi - lo).max() / 2) or 1.0
        if morphs: s = max(s, max(float(np.abs(m).max()) for m in morphs.values()))
        q = np.round((P - mid) / s * 32767).astype(np.int16); at = { "POSITION": self.acc(q, 5122, "VEC3", True, minmax=True), "NORMAL": self.acc(np.round(np.clip(N, -1, 1) * 127).astype(np.int8), 5120, "VEC3", True) }
        if C is not None: at["COLOR_0"] = self.acc(np.round(np.clip(C, 0, 1) * 255).astype(np.uint8), 5121, "VEC4", True)
        if joints is not None: at["JOINTS_0"] = self.acc(joints.astype(np.uint8), 5121, "VEC4"); at["WEIGHTS_0"] = self.acc(weights.astype(np.uint8), 5121, "VEC4", True)
        if uv is not None: at["TEXCOORD_0"] = self.acc(np.asarray(uv, np.float32), 5126, "VEC2")
        big = len(P) > 65535; pr = { "attributes": at, "indices": self.acc(np.asarray(T).reshape(-1).astype(np.uint32 if big else np.uint16), 5125 if big else 5123, "SCALAR", target=34963) }
        m = { "name": name, "primitives": [ pr ] }
        if morphs: pr["targets"] = [ { "POSITION": self.sparse(np.round(d / s * 32767).astype(np.int16)) } for d in morphs.values() ]; m["extras"] = { "targetNames": list(morphs) }
        self.j["meshes"].append(m); node = { "name": name, "mesh": len(self.j["meshes"]) - 1, "translation": mid.tolist(), "scale": [ s ] * 3 }
        if extras: node["extras"] = extras
        self.j["scenes"][0]["nodes"].append(len(self.j["nodes"])); self.j["nodes"].append(node)
    def save(self, file, extras=None):
        while len(self.b) % 4: self.b.append(0)
        if extras: self.j["scenes"][0]["extras"] = extras
        self.j["buffers"][0]["byteLength"] = len(self.b); t = json.dumps(self.j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4)
        with open(file, "wb") as f: f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(self.b)) + struct.pack("<II", len(t), 0x4E4F534A) + t + struct.pack("<II", len(self.b), 0x004E4942) + self.b)
        return 28 + len(t) + len(self.b)
