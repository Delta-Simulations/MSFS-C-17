"""Lower-detail skinned crew via endpoint quadric decimation.

Input section order follows soldier_tac.glb nodes 15, 96..109. The simplify
function is stateless, only needs NumPy, and never changes the high LOD.
Every retained vertex is an original complete (pos,norm,uv,joints,weights)
record. Geometric seams contract as a unit, with separate UV wedge indices.
"""
import numpy as np

# Thin eye layers and the many small facets on the intercom and pads can
# lose more detail than the clothing silhouette or the hands holding links.
_RATIOS = (.08, .26, .52, .20, .40, .58, .71, .45, .17, .75, .88, .20,
           .47, .40, .59)


def _cross2(a, b):
    return a[...,0]*b[...,1] - a[...,1]*b[...,0]


def _reduce(section, ratio):
    mat, p, n, uv, faces, joints, weights = section
    count = len(p)
    target = max(12, round(len(faces) * ratio))
    if len(faces) <= target:
        return section
    tri = np.asarray(faces, dtype=np.int64)
    verts, weld = np.unique(p.round(6), axis=0, return_inverse=True)
    weld = weld.ravel()
    # Homogeneous coordinates and cumulative error quadrics. Keep the
    # original surface planes throughout the pass, including removed faces.
    h = np.c_[verts,np.ones(len(verts))]
    a, b, c = p[tri].transpose(1,0,2)
    norm = np.cross(b-a,c-a)
    norm /= np.maximum(1e-15,np.linalg.norm(norm,axis=1)[:,None])
    plane = np.c_[norm, -np.sum(a*norm,axis=1)]
    q = np.zeros((len(h),4,4))
    np.add.at(q,weld[tri].ravel(),np.repeat(plane[:,:,None]*plane[:,None,:],3,axis=0))
    # Sparse influence vectors may use different joint palette orders.
    unique, ix = np.unique(joints,return_inverse=True)
    skin = np.zeros((count,len(unique)))
    np.add.at(skin,(np.repeat(np.arange(count),4),ix.ravel()),weights.ravel())
    # Edges contract toward an existing endpoint. This keeps the original
    # texel alignment along seams, with no generated blend interpolations.
    for _ in range(64):
        if len(tri) <= target:
            break
        geom = weld[tri]
        a, b, c = p[tri].transpose(1,0,2)
        face_normal = np.cross(b-a,c-a)
        face_area = np.linalg.norm(face_normal,axis=1)
        a, b, c = uv[tri].transpose(1,0,2)
        uv_area = _cross2(b-a,c-a)

        # Lookup tables for all directed physical edges and their UV wedges.
        arcs = np.concatenate((tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]))
        arcs = np.vstack([arcs,arcs[:,::-1]])
        key = weld[arcs[:,0]]*count+weld[arcs[:,1]]
        edges, edge_faces = np.unique(key,return_counts=True)
        src, dst = np.divmod(edges,count)
        border = np.zeros(len(h),bool)
        border[src[edge_faces==1]] = True
        wedges = np.unique(arcs[:,0]*count+arcs[:,1])
        left,right = np.divmod(wedges,count)
        wedge_id = np.searchsorted(edges,weld[left]*count+weld[right])
        first = np.argsort(wedge_id)
        offset = np.searchsorted(wedge_id[first],np.arange(len(edges)+1))
        sizes = np.bincount(weld[np.unique(tri)],minlength=len(h))
        degree = np.bincount(src,minlength=len(h))
        valid = ((src!=dst) & (edge_faces<=2) & (degree[src]>=4)
                 & (~border[src] | (edge_faces==1))
                 & (np.diff(offset)==sizes[src]))
        if not valid.any():
            break
        # Rejects abrupt material, skin and UV changes along a candidate.
        dp = p[left]-p[right]
        dn = n[left]-n[right]
        dt = uv[left]-uv[right]
        dw = skin[left]-skin[right]
        cost = (.025*np.sum(dp*dp,axis=1) + .000015*np.sum(dn*dn,axis=1)
                + .0002*np.sum(dt*dt,axis=1) + .0005*np.sum(dw*dw,axis=1))
        score = np.zeros(len(edges))
        np.maximum.at(score,wedge_id,cost)
        score += np.maximum(0.,np.einsum('ij,ijk,ik->i',h[dst],q[src],h[dst]))
        order = np.flatnonzero(valid)
        order = order[score[order].argsort(kind='stable')]

        # Select independent stars. An edge is considered only when its
        # incident faces won't be changed by another collapse in this batch.
        neighbors = [set() for _ in range(len(h))]
        for i,j in zip(src.tolist(), dst.tolist()):
            neighbors[i].add(j)
        remap = np.arange(count)
        blocked = np.zeros(len(h),bool)
        chosen = []
        budget = len(tri)-target
        for e in order:
            i,j = src[e],dst[e]
            if blocked[i] or blocked[j]:
                continue
            if len(neighbors[i] & neighbors[j]) != edge_faces[e]:
                continue
            w = first[offset[e]:offset[e+1]]
            if len(w)>1 and (len(set(left[w]))!=len(w) or len(set(right[w]))!=len(w)):
                continue
            remap[left[w]] = right[w]
            chosen.append(e)
            blocked[j] = True
            blocked[i] = True
            blocked[list(neighbors[i])] = True
            budget -= edge_faces[e]
            if budget<=0:
                break
        if not chosen:
            break
        chosen = np.array(chosen)
        # Detect inverted or sliver triangles, both on the skin and in the
        # UV atlas. Reject a bad contraction across *all* of its face corners.
        mapped = remap[tri]
        remove = np.any(weld[mapped]==np.roll(weld[mapped],1,axis=1),axis=1)
        a, b, c = p[mapped].transpose(1,0,2)
        normal = np.cross(b-a,c-a)
        area = np.linalg.norm(normal,axis=1)
        a,b,c = uv[mapped].transpose(1,0,2)
        uv_new = _cross2(b-a,c-a)
        bad = (~remove & np.any(tri!=mapped,axis=1)
               & ((np.sum(normal*face_normal,axis=1) < .35*face_area*area)
                  | (area < np.maximum(1e-11,.04*face_area))
                  | (uv_new*uv_area < .04*uv_area**2)))
        rejected = np.zeros(len(h),bool)
        rejected[geom[bad].ravel()] = True
        good = chosen[~rejected[src[chosen]]]
        if not len(good):
            break
        remap[rejected[weld]] = np.flatnonzero(rejected[weld])
        mapped = remap[tri]
        tri = mapped[~np.any(weld[mapped]==np.roll(weld[mapped],1,axis=1),axis=1)]
        q[dst[good]] += q[src[good]]

    if not len(tri):
        raise ValueError("Simplification removed a complete soldier section")
    used, f = np.unique(tri,return_inverse=True)
    return (mat,p[used],n[used],uv[used],f.reshape(-1,3).astype(faces.dtype),
            joints[used],weights[used])


def simplify(data):
    """Reduce one ordered 15-section soldier before merging by atlas material."""
    if len(data)!=len(_RATIOS):
        raise ValueError("Expected 15 soldier_tac.glb sections in their source order")
    return [_reduce(section,ratio) for section,ratio in zip(data,_RATIOS)]
