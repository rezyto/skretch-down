#!/usr/bin/env python3
"""Hold-out tests for Casa 3D v2 (tasks not covered by the exam)."""
import asyncio, sys, math, os, json, random, traceback
import numpy as np
sys.argv = ['x', '/home/claude/casa3d/v2/index.html', '/home/claude/holdout']
sys.path.insert(0, '/home/claude/exam')
import run_exam as R
from playwright.async_api import async_playwright
R.SHOTS = '/home/claude/holdout/shots'; os.makedirs(R.SHOTS, exist_ok=True)

RES = []; NOTES = []; OPLOG = []
def rec(tid, ok, msg):
    st = 'PASS' if ok else 'FAIL'
    RES.append((tid, st, msg)); print(f'{tid:5s} {st} {msg}', flush=True)

MM = 1e-3
def edge_count(m):
    cnt = {}
    for f in m['f']:
        for L in [f['o']] + list(f.get('h') or []):
            for i in range(len(L)):
                k = tuple(sorted((L[i], L[(i + 1) % len(L)]))); cnt[k] = cnt.get(k, 0) + 1
    return cnt
def closed(m):
    c = edge_count(m); bad = [k for k, v in c.items() if v != 2]; return not bad, len(bad)
def geo(m):
    c = R.check_model(m); p = []
    if c['nan']: p.append('NaN')
    if c['planar'] > 1e-6: p.append(f'non-planar {c["planar"]:.1e}')
    if c['dup']: p.append('dup/degenerate: ' + c['dup'][0])
    if c['overlap']: p.append(f'overlapping faces {c["overlap"][:2]}')
    if c['orient']: p.append(f'{len(c["orient"])} misoriented edges')
    # face boundary edges must exist in m.e
    E = set(tuple(sorted(e)) for e in (m.get('e') or []))
    miss = [k for k in edge_count(m) if k not in E]
    if miss: p.append(f'{len(miss)} face edges missing from e[]')
    return p
def vfind(m, p, tol=1e-6):
    V = np.array(m['v'], float); d = np.linalg.norm(V - np.array(p, float), axis=1); return int(np.argmin(d)) if d.min() < tol else None

async def hover_world(s, p):
    x, y, z = await s.proj(p); await s.d.pen_hover(x + 1.3, y - 1.1); await s.pg.wait_for_timeout(40)
    await s.d.pen_hover(x + 1.3, y - 1.1); await s.pg.wait_for_timeout(40)

async def vcb_pad(s, text):
    """types using the on-screen pad (what a phone user actually has)."""
    await s.pg.tap('#vcbIn'); await s.pg.wait_for_timeout(120)
    for ch in text.replace('-', '−'):
        tok = ch
        btn = s.pg.locator('#padGrid button', has_text=tok).first
        if text.endswith('cm') and ch in 'cm': continue
        await btn.tap(); await s.pg.wait_for_timeout(15)
    if text.endswith('cm'): await s.pg.locator('#padGrid button', has_text='cm').first.tap()
    await s.pg.locator('#padGrid button.ok').tap(); await s.pg.wait_for_timeout(150)

async def line_poly(s, start, segs, close=True):
    """segs = [(dir(3), length_text)]. pen tap start, hover in direction, type length."""
    await s.tool('line'); await s.pen_tap_world(start)
    p = np.array(start, float)
    for d, L in segs:
        d = np.array(d, float); Lf = float(L.replace(',', '.'))
        await hover_world(s, (p + d * Lf * 0.5).tolist())
        await s.vcb(L); p = p + d * Lf
    if close: await s.pen_tap_world(start)
    return p

async def box(s, w='6;4', h='2,7'):
    return await R.build_box(s, w, h)

# ------------------------------------------------------------------ tasks
async def t1_L(s, record=True):
    L = [((1,0,0),'6'),((0,0,1),'3'),((-1,0,0),'3'),((0,0,1),'3'),((-1,0,0),'3')]
    await line_poly(s, (0,0,0), L)
    m = await s.model(); F = R.faces(m)
    want = np.array([(0,0,0),(6,0,0),(6,0,3),(3,0,3),(3,0,6),(0,0,6)], float)
    ok = len(F) == 1 and len(F[0].o) == 6 and all(np.min(np.linalg.norm(F[0].P - q, axis=1)) < MM for q in want) and abs(F[0].area - 27) < 1e-3
    await s.shot('t1_L.png')
    if record: rec('H1', ok and not geo(m), f'{len(F)} faces, verts={[list(np.round(p,3)) for p in F[0].P] if F else m["v"]}, area={F[0].area if F else 0:.3f} {geo(m)}')
    return ok

async def t2_offset_L(s):
    if not await t1_L(s, False): rec('H2', False, 'setup L failed'); return
    await s.tool('offset')
    a = await s.proj([1.0, 0, 1.0]); await s.d.pen_tap(a[0], a[1])
    b = await s.proj([1.3, 0, 1.3]); await s.d.pen_hover(b[0], b[1]); await s.pg.wait_for_timeout(50)
    await s.vcb('0,2'); m = await s.model()
    F = R.faces(m)
    # expected inner L: (0.2,0.2),(5.8,0.2),(5.8,2.8),(2.8,2.8),(2.8,5.8),(0.2,5.8)
    wantI = np.array([(.2,0,.2),(5.8,0,.2),(5.8,0,2.8),(2.8,0,2.8),(2.8,0,5.8),(.2,0,5.8)])
    hasI = [G for G in F if len(G.o) == 6 and all(np.min(np.linalg.norm(G.P - q, axis=1)) < MM for q in wantI)]
    if not hasI:
        rec('H2', False, f'offset 0,2 did not create inner L at 0,2 (faces {len(F)}; verts {np.round(np.array(m["v"]),3).tolist()})'); await s.shot('t2_offset_fail.png'); return
    await s.push_typed((0.1, 0, 1.5), '2,7'); m = await s.model(); await s.view('iso'); await s.shot('t2_walls.png')
    V = np.array(m['v']); top = V[np.abs(V[:,1]-2.7) < MM]
    innerF = [G for G in R.faces(m) if G.axis()==1 and abs(G.c[1])<1e-6 and abs(G.area-(5.6*2.6+2.6*3.0))<1e-3]
    # thickness: every outer vertical wall plane has a parallel inner plane at 0.2
    cl, nb = closed(m); g = geo(m)
    probs = []
    if len(top) != 12: probs.append(f'{len(top)} verts at 2,7 (want 12)')
    if not innerF: probs.append('inner floor L missing')
    if not cl: probs.append(f'not closed: {nb} edges not in exactly 2 faces')
    if g: probs += g
    # thickness check via sample points: segment from outside to inside at x=3,z=-0.1 → 0.2
    hits = []
    for a_, b_ in [((3,1,-0.5),(3,1,0.5)), ((6.5,1,1.5),(5.5,1,1.5)), ((4.5,1,3.5),(4.5,1,2.5))]:
        hh = R.seg_hits_faces(m, a_, b_); hits.append(len(hh))
    if hits != [2,2,2]: probs.append(f'wall crossings {hits} (want 2 each)')
    rec('H2', not probs, '; '.join(probs) or f'hollow L walls, 12 top verts, inner floor ok, closed')

async def t3_door(s):
    # hollow box via offset, then door on outer front wall, push through 0,2
    await s.rect_typed((0,0,0), '6;4'); m = await s.model(); F = R.faces(m)[0]
    lo0, hi0 = F.lo, F.hi
    await s.tool('offset'); c = F.c; a = await s.proj(c.tolist()); await s.d.pen_tap(a[0], a[1])
    b = await s.proj([lo0[0]+0.5, 0, c[2]]); await s.d.pen_hover(b[0], b[1]); await s.vcb('0,2')
    await s.push_typed((lo0[0]+0.1, 0, c[2]), '2,7'); await s.view('iso'); m = await s.model()
    lo, hi = R.bbox(m)
    # pick the outer wall facing camera: the z=hi or z=lo
    cam = await s.ev('__ex.camState()'); zf = hi[2] if cam['pos'][2] > c[2] else lo[2]; zin = zf - 0.2 if zf == hi[2] else zf + 0.2
    # start rect on bottom edge, 2 m from corner
    await s.tool('rect'); await s.pen_tap_world((lo[0]+2.0, 0, zf)); await s.vcb('0,9;2,1')
    m1 = await s.model()
    D = R.find_faces(m1, lambda G: G.axis()==2 and abs(G.c[2]-zf)<1e-6 and R.dims_close(G,[0.9,2.1]))
    if not D: rec('H3', False, f'door face 0,9×2,1 not created on wall z={zf} ({len(m1["f"])} faces)'); await s.shot('t3_fail.png'); return
    G = D[0]; probs = []
    if abs(G.lo[1]) > MM: probs.append(f'door bottom at {G.lo[1]:.3f}')
    c = G.c; a = await s.proj(c.tolist()); bb = await s.proj((c + np.array([0,0, zin-zf])).tolist())
    dv = R.nrm(np.array([bb[0]-a[0], bb[1]-a[1]]))
    await s.tool('push'); await s.d.pen_drag([(a[0]+dv[0]*3*t, a[1]+dv[1]*3*t) for t in range(11)])
    await s.vcb('0,2'); m2 = await s.model(); await s.shot('t3_door.png')
    hits = R.seg_hits_faces(m2, [c[0], 1.0, zf + (0.3 if zf==hi[2] else -0.3)], [c[0], 1.0, zin - (0.3 if zf==hi[2] else -0.3)])
    if hits: probs.append(f'opening blocked by faces {hits}')
    # floor across the doorway: there should be a face at y=0 under the door between zf and zin (threshold)
    thr = R.seg_hits_faces(m2, [c[0], 0.05, (zf+zin)/2], [c[0], -0.05, (zf+zin)/2])
    cl, nb = closed(m2); g = geo(m2)
    if not cl: probs.append(f'{nb} non-manifold edges')
    probs += g
    rec('H3', not probs, '; '.join(probs) or f'door opening through 0,2 wall, threshold faces {len(thr)}')

async def t4_gable(s):
    m = await box(s); lo, hi = R.bbox(m)
    # top face; ridge along x through mid of z
    zm = (lo[2]+hi[2])/2; Y = hi[1]
    await s.tool('line'); await s.pen_tap_world((lo[0], Y, zm)); await s.pen_tap_world((hi[0], Y, zm))
    await s.pg.keyboard.press('Escape'); m1 = await s.model()
    tops = R.find_faces(m1, lambda G: G.axis()==1 and abs(G.c[1]-Y)<1e-6)
    if len(tops) != 2: rec('H4', False, f'ridge line did not split top ({len(tops)} top faces)'); return
    await s.tool('move'); await s.pen_tap_world(((lo[0]+hi[0])/2 + 0.7, Y, zm))
    await hover_world(s, ((lo[0]+hi[0])/2 + 0.7, Y + 1.0, zm))
    await s.vcb('1,5'); m2 = await s.model(); await s.view('iso'); await s.shot('t4_gable.png')
    V = np.array(m2['v']); probs = []
    r1 = vfind(m2, (lo[0], Y+1.5, zm)); r2 = vfind(m2, (hi[0], Y+1.5, zm))
    if r1 is None or r2 is None: probs.append(f'ridge not at y={Y+1.5:.2f}: maxY={V[:,1].max():.3f}; verts at top {V[V[:,1]>Y-1e-6].round(3).tolist()}')
    if abs(V[:,1].max() - (Y+1.5)) > MM: probs.append(f'max height {V[:,1].max():.3f}')
    cl, nb = closed(m2)
    if not cl: probs.append(f'not closed ({nb} bad edges) — gable ends have gaps?')
    probs += geo(m2)
    gab = R.find_faces(m2, lambda G: G.axis()==0 and len(G.o)>=5)
    if len(gab) != 2: probs.append(f'{len(gab)} pentagonal gable faces (want 2)')
    rec('H4', not probs, '; '.join(probs) or f'gable roof ok, {len(m2["f"])} faces')

async def t5_tape(s):
    m = await box(s); lo, hi = R.bbox(m)
    cam = await s.ev('__ex.camState()'); zf = hi[2] if cam['pos'][2] > (lo[2]+hi[2])/2 else lo[2]
    await s.tool('tape'); await s.pen_tap_world((lo[0], 0.7, zf))   # on vertical edge (not mid)
    await hover_world(s, (lo[0]+0.6, 0.7, zf)); await s.vcb('1')
    m1 = await s.model(); g = m1.get('g') or []
    gl = [x for x in g if x.get('d') and abs(abs(x['d'][1])-1)<1e-9 and abs(x['p'][0]-(lo[0]+1))<1e-9 and abs(x['p'][2]-zf)<1e-9]
    if not gl: rec('H5', False, f'guide at x={lo[0]+1} not created; guides={g}'); await s.shot('t5_fail.png'); return
    await s.tool('rect'); await s.pen_tap_world((lo[0]+1.0, 0, zf), dx=3, dy=-2); await s.vcb('0,9;2,1')
    m2 = await s.model(); await s.shot('t5_tape.png')
    D = R.find_faces(m2, lambda G: G.axis()==2 and abs(G.c[2]-zf)<1e-6 and R.dims_close(G,[0.9,2.1]))
    probs = []
    if not D: probs.append('rect 0,9×2,1 not created on wall')
    else:
        G = D[0]; c0 = np.array([lo[0]+1, 0, zf]); dmin = np.min(np.linalg.norm(G.P - c0, axis=1))
        if dmin > 1e-6: probs.append(f'corner {dmin*1000:.1f} mm from guide×edge intersection')
        if G.lo[0] < lo[0] + 1 - 1e-6: probs.append(f'rect went left of guide (x from {G.lo[0]:.3f})')
    probs += geo(m2)
    rec('H5', not probs, '; '.join(probs) or 'guide 1,0 + rect exactly on guide×edge')

async def t6_locks(s):
    probs = []
    await s.tool('line'); await s.pen_tap_world((0,0,0))
    await s.pg.tap('#locks button[data-lock="0"]'); await s.pg.wait_for_timeout(80)
    # pen goes diagonal on ground
    await s.pen_tap_world((2.0, 0, 1.3))
    await s.pg.keyboard.press('Escape'); m = await s.model()
    E = m.get('e') or []
    if not E: probs.append('red lock: no line')
    else:
        a, b = (np.array(m['v'][i]) for i in E[-1]); d = b - a
        if R.axis_dev_deg(d) > 0.5 or abs(d[0]) < 1e-6 or abs(d[1])>1e-9 or abs(d[2])>1e-9: probs.append(f'red lock: line dir {np.round(d,3)}')
    # blue lock: vertical even when pen moves sideways
    await s.tool('line'); await s.pen_tap_world((-2, 0, 0))
    await s.pg.tap('#locks button[data-lock="2"]'); await s.pg.wait_for_timeout(80)
    await hover_world(s, (-1.2, 0, 0.8)); await s.vcb('2,5')
    await s.pg.keyboard.press('Escape'); m = await s.model()
    v = vfind(m, (-2, 2.5, 0)); v2 = vfind(m, (-2, -2.5, 0))
    if v2 is not None: NOTES.append('H6: blue lock with pen to the lower side draws DOWN below ground (-2,5) — legal but surprising')
    if v is None and v2 is None: probs.append(f'blue lock + typed 2,5 did not end at (-2,2.5,0); last edge {[m["v"][i] for i in (m["e"] or [[0,0]])[-1]]}')
    # green lock while pen goes along red
    await s.tool('line'); await s.pen_tap_world((3, 0, -2))
    await s.pg.tap('#locks button[data-lock="1"]'); await s.pg.wait_for_timeout(80)
    await hover_world(s, (4.5, 0, -1.8)); await s.vcb('1,5'); await s.pg.keyboard.press('Escape')
    m = await s.model(); v = vfind(m, (3, 0, -0.5)) or vfind(m, (3, 0, -3.5))
    if v is None: probs.append('green lock + typed 1,5 not along green axis')
    # locks visible on screen and not overlapping hint
    rec('H6', not probs, '; '.join(probs) or 'axis lock buttons force direction (red, blue, green)')

async def t7_undo_all(s):
    await s.rect_typed((0,0,0), '5;4'); F = R.faces(await s.model())
    await s.push_typed(F[0].c, '2,7'); m = await s.model(); lo, hi = R.bbox(m)
    await s.view('iso')
    await s.tool('line'); await s.pen_tap_world((lo[0], hi[1], (lo[2]+hi[2])/2)); await s.pen_tap_world((hi[0], hi[1], (lo[2]+hi[2])/2)); await s.pg.keyboard.press('Escape')
    await s.tool('paint'); await s.pen_tap_world(((lo[0]+hi[0])/2, 1.3, hi[2] if (await s.ev('__ex.camState()'))['pos'][2] > 0 else lo[2]))
    final = await s.model(); states = []
    n = 0
    while not await s.ev("document.getElementById('undo').disabled") and n < 50:
        await s.pg.tap('#undo'); await s.pg.wait_for_timeout(60); n += 1; states.append(await s.model())
    empty = await s.model(); probs = []
    if empty['v'] or empty['f'] or (empty.get('e') or []): probs.append(f'after {n} undos model not empty ({len(empty["f"])} faces, {len(empty["v"])} verts)')
    k = 0
    while not await s.ev("document.getElementById('redo').disabled") and k < 50:
        await s.pg.tap('#redo'); await s.pg.wait_for_timeout(60); k += 1
    back = await s.model()
    if not R.eqm(back, final): probs.append(f'redo all ({k}) != final model')
    await s.pg.reload(); await s.pg.wait_for_timeout(900); rl = await s.model()
    if not R.eqm(rl, final): probs.append('reload changed model')
    und = await s.ev("document.getElementById('undo').disabled")
    if und: NOTES.append('H7: undo history lost after reload')
    rec('H7', not probs, '; '.join(probs) or f'{n} undos to empty, {k} redos identical, reload identical')

async def t8_erase(s):
    probs = []
    await s.rect_typed((0,0,0), '4;3'); F = R.faces(await s.model())[0]
    # split with a line from mid to mid of the long edges
    lo, hi = F.lo, F.hi; xm = (lo[0]+hi[0])/2
    await s.tool('line'); await s.pen_tap_world((xm, 0, lo[2])); await s.pen_tap_world((xm, 0, hi[2])); await s.pg.keyboard.press('Escape')
    m = await s.model()
    if len(m['f']) != 2: probs.append(f'line did not split rect ({len(m["f"])} faces)')
    await s.tool('erase'); await s.pen_tap_world((xm, 0, lo[2] + (hi[2]-lo[2])*0.37))
    m = await s.model(); F2 = R.faces(m)
    if len(F2) != 1 or abs(F2[0].area - 12) > 1e-6: probs.append(f'erasing splitting edge: {len(F2)} faces, areas {[round(G.area,3) for G in F2]}')
    elif len(F2[0].o) != 4: NOTES.append(f'merged face keeps {len(F2[0].o)} vertices (collinear leftovers at midpoints)')
    probs += [f'after merge: {x}' for x in geo(m)]
    # erase face → edges remain
    ne = len(m.get('e') or [])
    await s.pen_tap_world(((lo[0]+hi[0])/2 + 0.6, 0, (lo[2]+hi[2])/2 + 0.4))
    m = await s.model()
    if m['f']: probs.append(f'face not erased ({len(m["f"])} faces)')
    if len(m.get('e') or []) < 4: probs.append(f'erasing face also removed edges ({len(m.get("e") or [])} left of {ne})')
    rec('H8', not probs, '; '.join(probs) or 'erase edge merges coplanar faces; erase face keeps edges')

async def t9_paint(s):
    await s.rect_typed((0,0,0), '4;3'); m0 = await s.model(); F = R.faces(m0)[0]; c0 = m0['f'][0]['c']
    await s.tool('paint'); btns = await s.pg.query_selector_all('#palette button')
    await btns[4].tap(); await s.pg.wait_for_timeout(60)
    await s.pen_tap_world(F.c); m1 = await s.model(); c1 = m1['f'][0]['c']
    await s.pg.tap('#undo'); await s.pg.wait_for_timeout(80); m2 = await s.model()
    await s.shot('t9_paint.png')
    ok = c1 != c0 and m2['f'][0]['c'] == c0 and R.eqm(m2, m0)
    rec('H9', ok, f'color {c0} → {c1} → undo {m2["f"][0]["c"]}')

async def t10_rect_wall_drag(s):
    m = await box(s); lo, hi = R.bbox(m)
    cam = await s.ev('__ex.camState()'); zf = hi[2] if cam['pos'][2] > (lo[2]+hi[2])/2 else lo[2]
    a = await s.proj((lo[0]+1.5, 0.8, zf)); b = await s.proj((lo[0]+3.1, 2.0, zf))
    pts = [(a[0] + (b[0]-a[0])*t/12 + (3 if t%2 else -2), a[1] + (b[1]-a[1])*t/12 + (2 if t%3 else -1)) for t in range(13)]
    await s.tool('rect'); await s.d.pen_drag(pts); m1 = await s.model(); await s.shot('t10_wallrect.png')
    new = [G for G in R.faces(m1) if G.axis()==2 and abs(G.c[2]-zf)<1e-6 and G.area < 5]
    probs = []
    if not new: probs.append(f'no rect face on the wall plane z={zf} (faces {len(m1["f"])}; new verts {[v for v in m1["v"] if v not in m["v"]]})')
    else:
        G = new[0]
        for i in range(len(G.P)):
            d = G.P[(i+1)%len(G.P)] - G.P[i]
            if R.axis_dev_deg(d) > 0.5: probs.append(f'edge not axis aligned {np.round(d,3)}')
        wall = [W for W in R.faces(m1) if W.axis()==2 and abs(W.c[2]-zf)<1e-6 and W.idx != G.idx]
        if not any(W.h for W in wall) and len(wall) < 2: probs.append('wall not split/holed')
    probs += geo(m1)
    rec('H10', not probs, '; '.join(probs) or f'rect on wall {R.fmtd(new[0].dims())}, aligned, cuts wall')

async def t11_retype(s):
    probs = []
    # push: drag then retype
    await s.rect_typed((0,0,0), '4;3'); F = R.faces(await s.model())[0]
    a = await s.proj(F.c.tolist()); await s.tool('push')
    await s.d.pen_drag([(a[0], a[1] - 6*t) for t in range(15)]); await s.vcb('3')
    m = await s.model(); lo, hi = R.bbox(m)
    if abs(hi[1]-3) > MM or len(m['f']) != 6: probs.append(f'push retype: height {hi[1]:.3f}, {len(m["f"])} faces')
    # retype twice (correct the correction)
    await s.vcb('2,5'); m = await s.model(); lo, hi = R.bbox(m)
    if abs(hi[1]-2.5) > MM or len(m['f']) != 6: probs.append(f'push 2nd retype: height {hi[1]:.3f}, {len(m["f"])} faces')
    # line: two taps, end, then type
    await s.tool('line'); await s.pen_tap_world((-3, 0, 0)); await s.pen_tap_world((-3, 0, 1.4)); await s.pg.keyboard.press('Escape')
    await s.vcb('2,5'); m = await s.model()
    if vfind(m, (-3, 0, 2.5)) is None: probs.append(f'line retype after finish: no vertex at length 2,5 (edges {len(m["e"])})')
    if vfind(m, (-3, 0, 1.4)) is not None: probs.append('line retype left the old 1,4 endpoint')
    # line while chain still active: tap, tap, type → SketchUp would resize? we accept "next segment" but record
    # move: drag edge then retype
    await s.tool('move'); x0 = (await s.model())
    pfrom = (lo[0], hi[1], (lo[2]+hi[2])/2)
    await s.pen_tap_world(pfrom); await hover_world(s, (lo[0]-0.6, hi[1], (lo[2]+hi[2])/2)); await s.pen_tap_world((lo[0]-0.6, hi[1], (lo[2]+hi[2])/2))
    await s.vcb('1'); m = await s.model(); V = np.array(m['v'])
    mv = vfind(m, (lo[0]-1, hi[1], lo[2])) if vfind(m,(lo[0]-1, hi[1], lo[2])) is not None else vfind(m,(lo[0]-1, hi[1], hi[2]))
    if mv is None: probs.append(f'move retype: edge not at x={lo[0]-1:.3f}; top-left verts {[v for v in m["v"] if v[1]>hi[1]-1e-6 and v[0]<lo[0]+1e-6]}')
    probs += geo(m)
    rec('H11', not probs, '; '.join(probs) or 'retype corrects push (twice), line, move')

async def t12_finger(s):
    probs = []
    m = await box(s); r = await s.crect()
    # move camera away, then double tap empty space
    for _ in range(3): await s.d.pan2((r[0]+r[2])/2, (r[1]+r[3])/2, 150, 180)
    await s.d.pinch((r[0]+r[2])/2, (r[1]+r[3])/2, 200, 60)
    # find an empty spot (top-left area of canvas)
    ex, ey = r[0] + 40, r[1] + 120
    hit = await s.ev(f'(()=>{{const c=__casa; return null}})()')
    for _ in range(2):
        await s.d.touch('touchStart', [(1, (ex, ey))]); await s.pg.wait_for_timeout(40); await s.d.touch('touchEnd', []); await s.pg.wait_for_timeout(90)
    await s.pg.wait_for_timeout(400)
    V = np.array(m['v']); P = [await s.proj(v.tolist()) for v in V]
    ins = all(r[0] <= p[0] <= r[2] and r[1] <= p[1] <= r[3] for p in P)
    xs = [p[0] for p in P]; ys = [p[1] for p in P]; frac = max(max(xs)-min(xs), max(ys)-min(ys)) / min(r[2]-r[0], r[3]-r[1])
    if not ins or frac < 0.3: probs.append(f'double-tap empty: model not framed (inside={ins}, size {frac:.0%})')
    # two finger tap = undo
    n0 = len((await s.model())['f'])
    cx, cy = (r[0]+r[2])/2, (r[1]+r[3])/2
    await s.d.touch('touchStart', [(1, (cx-40, cy)), (2, (cx+40, cy))]); await s.pg.wait_for_timeout(60); await s.d.touch('touchEnd', []); await s.pg.wait_for_timeout(200)
    n1 = len((await s.model())['f'])
    if n1 == n0: probs.append('two-finger tap did not undo')
    # three-finger tap = redo
    await s.d.touch('touchStart', [(1, (cx-60, cy)), (2, (cx, cy)), (3, (cx+60, cy))]); await s.pg.wait_for_timeout(60); await s.d.touch('touchEnd', []); await s.pg.wait_for_timeout(200)
    n2 = len((await s.model())['f'])
    if n2 != n0: probs.append(f'three-finger tap did not redo ({n2} vs {n0})')
    # realistic two-finger tap: fingers land 30 ms apart and lift 30 ms apart
    await s.d.touch('touchStart', [(1, (cx-40, cy))]); await s.pg.wait_for_timeout(30)
    await s.d.touch('touchStart', [(1, (cx-40, cy)), (2, (cx+40, cy))]); await s.pg.wait_for_timeout(50)
    await s.d.touch('touchEnd', [(2, (cx+40, cy))]); await s.pg.wait_for_timeout(30); await s.d.touch('touchEnd', []); await s.pg.wait_for_timeout(200)
    n3 = len((await s.model())['f'])
    if n3 == n2: probs.append('staggered (real-world) two-finger tap did not undo')
    rec('H12', not probs, '; '.join(probs) or 'double-tap fits, 2-finger undo, 3-finger redo')

async def t13_random(s):
    rnd = random.Random(int(os.environ.get("SEED", "7"))); probs = []; n0 = len(R.ERRORS)
    await s.rect_typed((0,0,0), '6;5'); F = R.faces(await s.model())[0]; await s.push_typed(F.c, '3')
    await s.view('iso')
    ops = []
    for k in range(30):
        m = await s.model(); FF = R.faces(m)
        if not FF: break
        cam = await s.ev('__ex.camState()'); cpos = np.array(cam['pos'])
        vis = [G for G in FF if G.n.dot(cpos - G.c) > 0 and G.area > 0.3]
        if not vis: await s.view('fit'); continue
        G = rnd.choice(vis); op = rnd.choice(['rect', 'push', 'line', 'push'])
        # interior point of G
        cands = []
        for _ in range(50):
            q = G.lo + (G.hi - G.lo) * np.array([rnd.uniform(.15,.85) for _ in range(3)])
            q = q - G.n * (G.n.dot(q) - G.plane_d())
            if G.contains(q): cands.append(q); break
        if not cands: continue
        q = cands[0]
        try:
            ok, _ = await s.onscreen(q.tolist())
            if not ok: await s.view('fit'); ok, _ = await s.onscreen(q.tolist())
            if not ok: continue
            if op == 'rect':
                txt = f'{rnd.choice(["0,5","0,8","1","0,3"])};{rnd.choice(["0,4","0,6","1"])}'; OPLOG.append(txt)
                await s.rect_typed(q.tolist(), txt)
            elif op == 'push':
                txt = rnd.choice(['0,3', '-0,2', '0,5', '0,1']); OPLOG.append(txt)
                await s.push_typed(q.tolist(), txt)
            else:
                # line across face between two boundary-ish points
                q2 = G.lo + (G.hi - G.lo) * np.array([rnd.uniform(.15,.85) for _ in range(3)]); q2 = q2 - G.n * (G.n.dot(q2) - G.plane_d())
                if not G.contains(q2): continue
                await s.tool('line'); await s.pen_tap_world(q.tolist()); await s.pen_tap_world(q2.tolist()); await s.pg.keyboard.press('Escape')
            ops.append(op); OPLOG.append((op, np.round(q,3).tolist(), np.round(G.n,2).tolist(), len(m['f'])))
        except Exception as e:
            ops.append(f'{op}!{e}')
        m = await s.model(); g = geo(m)
        if g: probs.append(f'after op {k} ({op} on face n={np.round(G.n,2).tolist()} at {np.round(q,2).tolist()}): {g[:2]}'); break
    m = await s.model(); await s.shot('t13_random.png')
    errs = R.ERRORS[n0:]
    if errs: probs.append(f'console errors: {errs[:2]}')
    rec('H13', not probs, '; '.join(probs) or f'{len(ops)} ops ({ops.count("rect")} rect, {ops.count("push")} push, {ops.count("line")} line), {len(m["f"])} faces, all checks ok')

async def t14_window_hollow(s):
    # window 1,2×1,1 sill 0,9 at 1,0 from corner via two guides, then push through 0,2 hollow wall
    await s.rect_typed((0,0,0), '6;4'); F = R.faces(await s.model())[0]; c = F.c; lo0 = F.lo
    await s.tool('offset'); a = await s.proj(c.tolist()); await s.d.pen_tap(a[0], a[1])
    b = await s.proj([lo0[0]+0.5, 0, c[2]]); await s.d.pen_hover(b[0], b[1]); await s.vcb('0,2')
    await s.push_typed((lo0[0]+0.1, 0, c[2]), '2,7'); await s.view('iso'); m = await s.model(); lo, hi = R.bbox(m)
    cam = await s.ev('__ex.camState()'); zf = hi[2] if cam['pos'][2] > c[2] else lo[2]; zin = zf - 0.2 if zf == hi[2] else zf + 0.2
    await s.tool('tape'); await s.pen_tap_world((lo[0]+2.3, 0, zf)); await hover_world(s, (lo[0]+2.3, 0.5, zf)); await s.vcb('0,9')
    await s.tool('tape'); await s.pen_tap_world((lo[0], 1.7, zf)); await hover_world(s, (lo[0]+0.5, 1.7, zf)); await s.vcb('1')
    await s.tool('rect'); await s.pen_tap_world((lo[0]+1, 0.9, zf), dx=2, dy=2); await s.vcb('1,2;1,1')
    m1 = await s.model()
    W = R.find_faces(m1, lambda G: G.axis()==2 and abs(G.c[2]-zf)<1e-6 and R.dims_close(G,[1.2,1.1]))
    probs = []
    if not W: rec('H14', False, f'window face not created (guides {len(m1.get("g") or [])})'); await s.shot('t14_fail.png'); return
    G = W[0]
    if abs(G.lo[1]-0.9) > MM: probs.append(f'sill at {G.lo[1]:.3f}')
    if abs(G.lo[0]-(lo[0]+1)) > MM: probs.append(f'window starts {G.lo[0]-lo[0]:.3f} from corner')
    c = G.c; a = await s.proj(c.tolist()); bb = await s.proj((c + np.array([0,0,zin-zf])).tolist()); dv = R.nrm(np.array([bb[0]-a[0], bb[1]-a[1]]))
    await s.tool('push'); await s.d.pen_drag([(a[0]+dv[0]*3*t, a[1]+dv[1]*3*t) for t in range(11)]); await s.vcb('0,2')
    m2 = await s.model(); await s.shot('t14_window.png')
    hits = R.seg_hits_faces(m2, [c[0], c[1], zf + np.sign(zf-zin)*0.3], [c[0], c[1], zin - np.sign(zf-zin)*0.3])
    if hits: probs.append(f'window opening blocked by {len(hits)} faces')
    cl, nb = closed(m2)
    if not cl: probs.append(f'{nb} non-manifold edges')
    probs += geo(m2)
    rec('H14', not probs, '; '.join(probs) or 'window at 1,0/0,9 via guides, opened through hollow wall')

async def t15_pad(s):
    """what a phone user types with the on-screen pad; screenshot with pad open."""
    probs = []
    await s.tool('rect'); await s.pen_tap_world((0,0,0))
    await s.pg.tap('#vcbIn'); await s.pg.wait_for_timeout(200); await s.shot('t15_pad_open.png')
    info = await s.ev("""(()=>{const p=document.getElementById('pad').getBoundingClientRect(); const k=[...document.querySelectorAll('#padGrid button')].map(b=>b.textContent);
       const c=__ex.proj([0,0,0]); const h=document.getElementById('hint').getBoundingClientRect();
       return {top:p.top, h:p.height, keys:k, corner:c, ih:innerHeight}})()""")
    if info['corner'][1] > info['top']: probs.append(f'pad (top {info["top"]:.0f}px) hides the corner being drawn (y {info["corner"][1]:.0f})')
    if 'mm' not in info['keys'] or 'm' not in info['keys']: probs.append(f'pad has no "m"/"mm" keys (keys: {" ".join(info["keys"])})')
    await s.pg.tap('#padClose'); await s.pg.wait_for_timeout(100)
    await vcb_pad(s, '4;3'); m = await s.model(); F = R.faces(m)
    if not (len(F) == 1 and R.dims_close(F[0], [4, 3])): probs.append(f'pad typing 4;3 → {len(F)} faces {R.fmtd(F[0].dims()) if F else ""}')
    await s.tool('push'); await s.pen_tap_world(F[0].c); await vcb_pad(s, '270cm'); m = await s.model(); lo, hi = R.bbox(m)
    if abs(hi[1]-2.7) > MM: probs.append(f'pad 270cm → height {hi[1]:.3f}')
    # negative push typed with pad '−' then number
    top = R.find_faces(m, lambda G: G.axis()==1 and G.c[1] > 1)[0]
    await s.tool('push'); await s.pen_tap_world(top.c); await vcb_pad(s, '-0,5'); m = await s.model(); lo, hi = R.bbox(m)
    if abs(hi[1]-2.2) > MM: probs.append(f'pad −0,5 on top → height {hi[1]:.3f} (want 2,2)')
    rec('H15', not probs, '; '.join(probs) or 'pad usable, does not hide drawing')

async def t16_second_floor(s):
    m = await box(s); lo, hi = R.bbox(m)
    await s.tool('rect'); await s.pen_tap_world((lo[0]+1, hi[1], lo[2]+1)); await hover_world(s, (lo[0]+2.2, hi[1], lo[2]+1.8)); await s.vcb('3;2')
    m1 = await s.model(); new = R.find_faces(m1, lambda G: G.axis()==1 and abs(G.c[1]-hi[1])<1e-6 and R.dims_close(G,[3,2]))
    probs = []
    if not new: probs.append('rect on roof not created'); rec('H16', False, probs[0]); return
    await s.push_typed(new[0].c, '2,5'); m2 = await s.model(); lo2, hi2 = R.bbox(m2)
    if abs(hi2[1] - 5.2) > MM: probs.append(f'top at {hi2[1]:.3f}')
    cl, nb = closed(m2)
    if not cl: probs.append(f'{nb} non-manifold')
    probs += geo(m2)
    # roof face must now have a hole (no internal face under upper box)
    hits = R.seg_hits_faces(m2, [lo[0]+2, hi[1]-0.1, lo[2]+2], [lo[0]+2, hi[1]+0.1, lo[2]+2])
    if hits: probs.append(f'internal face left between floors ({len(hits)})')
    rec('H16', not probs, '; '.join(probs) or 'upper box on roof, single closed solid')

async def t17_line_split_wall(s):
    m = await box(s); lo, hi = R.bbox(m)
    cam = await s.ev('__ex.camState()'); zf = hi[2] if cam['pos'][2] > (lo[2]+hi[2])/2 else lo[2]
    await s.tool('line'); await s.pen_tap_world((lo[0]+2, 0, zf)); await hover_world(s, (lo[0]+2, 1.5, zf)); await s.vcb('2,7')
    await s.pg.keyboard.press('Escape'); m1 = await s.model()
    W = R.find_faces(m1, lambda G: G.axis()==2 and abs(G.c[2]-zf)<1e-6)
    probs = []
    if len(W) != 2: probs.append(f'vertical line on wall did not split it ({len(W)} faces in wall plane)')
    else:
        d = sorted(R.fmtd(G.dims()) for G in W)
        if not any(R.dims_close(G,[2,2.7]) for G in W): probs.append(f'split sizes {d}')
    probs += geo(m1)
    # push one part outward 0,5 (bay)
    if len(W) == 2:
        G = min(W, key=lambda G: G.area); await s.push_typed(G.c, '0,5'); m2 = await s.model()
        cl, nb = closed(m2)
        if not cl: probs.append(f'bay push: {nb} non-manifold')
        probs += geo(m2)
    rec('H17', not probs, '; '.join(probs) or 'line splits wall, partial push-out stays closed')

async def t18_ui(s):
    """layout problems at 412 px: overlaps of floating UI, hidden labels"""
    m = await box(s)
    await s.tool('line'); await s.shot('t18_ui_line.png')
    info = await s.ev("""(()=>{const ids=['hint','locks','leftBtns','palette','value','fitBtn','chip','toast','planBadge'];
      const R={}; for(const id of ids){const e=document.getElementById(id); if(!e||!__ex.vis(e)) continue; const r=e.getBoundingClientRect(); R[id]=[r.left,r.top,r.right,r.bottom];}
      const tb=[...document.querySelectorAll('#tools button')].map(b=>{const r=b.getBoundingClientRect(); return [b.dataset.tool, r.left, r.right, b.scrollWidth>b.clientWidth+1, getComputedStyle(b).fontSize]});
      return {R, tb, W:innerWidth}})()""")
    probs = []; Rr = info['R']; keys = list(Rr)
    for i in range(len(keys)):
        for j in range(i+1, len(keys)):
            a, b = Rr[keys[i]], Rr[keys[j]]
            if a[0] < b[2]-1 and b[0] < a[2]-1 and a[1] < b[3]-1 and b[1] < a[3]-1: probs.append(f'{keys[i]} overlaps {keys[j]}')
    off = [t[0] for t in info['tb'] if t[2] > info['W'] or t[1] < 0]
    if off: probs.append(f'tools off-screen (need horizontal scroll): {off}')
    small = [t[0] for t in info['tb'] if float(t[4][:-2]) < 11]
    if small: probs.append(f'tool labels < 11px: {small}')
    await s.tool('paint'); await s.shot('t18_ui_paint.png')
    info2 = await s.ev("""(()=>{const a=document.getElementById('palette').getBoundingClientRect(), b=document.getElementById('value').getBoundingClientRect(), c=document.getElementById('leftBtns').getBoundingClientRect(); return [[a.left,a.top,a.right,a.bottom],[b.left,b.top,b.right,b.bottom],[c.left,c.top,c.right,c.bottom]]})()""")
    a, b, c = info2
    if a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]: probs.append('palette overlaps measurement box')
    if a[0] < c[2] and c[0] < a[2] and a[1] < c[3] and c[1] < a[3]: probs.append('palette overlaps left buttons')
    rec('H18', not probs, '; '.join(probs) or 'no overlaps at 412px')

async def t19_push_holed_wall(s):
    m = await box(s); lo, hi = R.bbox(m)
    cam = await s.ev('__ex.camState()'); zf = hi[2] if cam['pos'][2] > (lo[2]+hi[2])/2 else lo[2]; sg = 1 if zf == hi[2] else -1
    await s.rect_typed((lo[0]+2, 1.0, zf), '1;1')
    m1 = await s.model()
    await s.push_typed((lo[0]+0.5, 2.0, zf), '1'); m2 = await s.model(); await s.shot('t19_holed_push.png')
    probs = []
    V = np.array(m2['v']); ext = V[:,2].max() if sg > 0 else V[:,2].min()
    if abs(ext - (zf + sg)) > MM: probs.append(f'wall did not move out 1 m (z extent {ext:.3f})')
    cl, nb = closed(m2)
    if not cl: probs.append(f'{nb} non-manifold/open edges')
    probs += geo(m2)
    rec('H19', not probs, '; '.join(probs) or 'push wall with a drawn window outward: clean')

async def t20_move_wall(s):
    m = await box(s); lo, hi = R.bbox(m)
    # move the right wall (x=hi) outward 1 m with Move tool: tap face, hover +x, type 1
    await s.tool('move'); await s.pen_tap_world((hi[0], 1.3, (lo[2]+hi[2])/2 + 0.3))
    await hover_world(s, (hi[0]+0.6, 1.3, (lo[2]+hi[2])/2 + 0.3)); await s.vcb('1')
    m2 = await s.model(); lo2, hi2 = R.bbox(m2); probs = []
    if abs(hi2[0] - hi[0] - 1) > MM or len(m2['f']) != 6: probs.append(f'x max {hi2[0]:.3f} (want {hi[0]+1:.3f}), {len(m2["f"])} faces')
    cl, nb = closed(m2)
    if not cl: probs.append(f'{nb} open edges')
    probs += geo(m2)
    rec('H20', not probs, '; '.join(probs) or 'move wall face 1 m: room enlarged, still 6 faces')

TASKS = [t1_L, t2_offset_L, t3_door, t4_gable, t5_tape, t6_locks, t7_undo_all, t8_erase, t9_paint, t10_rect_wall_drag,
         t11_retype, t12_finger, t13_random, t14_window_hollow, t15_pad, t16_second_floor, t17_line_split_wall, t18_ui, t19_push_holed_wall, t20_move_wall]

async def main():
    only = os.environ.get('ONLY')
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=R.CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for i, t in enumerate(TASKS):
            if only and t.__name__ not in only.split(','): continue
            s = await R.S(b, R.PHONE).open(); n0 = len(R.ERRORS)
            try: await asyncio.wait_for(t(s), 120)
            except Exception as e:
                rec(t.__name__, False, f'exception: {type(e).__name__}: {e}'); traceback.print_exc()
            if len(R.ERRORS) > n0: print('   console errors:', R.ERRORS[n0:][:3])
            await s.close()
        await b.close()
    print('\nSCORE', sum(1 for r in RES if r[1] == 'PASS'), '/', len(RES))
    print('NOTES', NOTES)
    print('ERRORS', sorted(set(R.ERRORS))[:5])
if __name__=='__main__': asyncio.run(main())
