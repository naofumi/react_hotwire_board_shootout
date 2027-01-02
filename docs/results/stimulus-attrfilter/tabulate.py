import re, glob, os, sys
from decimal import Decimal as D
R='/workspace/stimulus-attrfilter/raw'
def txt(f): return open(f).read()
def val(t, key):
    m = re.search(r'^'+re.escape(key)+r': (\S+)$', t, re.M)
    return m.group(1) if m else None
def samples(t, prefix):
    return [D(x) for x in re.findall(r'^'+re.escape(prefix)+r' sample \d+: (\S+)$', t, re.M)]
def median(xs):
    s=sorted(xs); n=len(s)
    return s[n//2] if n%2 else (s[n//2-1]+s[n//2])/2
def load(cell, rep, cond, app):
    f=f'{R}/{cell}-rep{rep}-{cond}-{app}.txt'
    return txt(f) if os.path.exists(f) else None

def lat_call(a, b, na, nb):
    # a, b: sample lists
    ma, mb = median(a), median(b)
    ra, rb = max(a)-min(a), max(b)-min(b)
    wider = max(ra, rb)
    gap = abs(ma-mb)
    if ma <= mb: fast, slow, nf, ns = a, b, na, nb
    else: fast, slow, nf, ns = b, a, nb, na
    call = 'within noise' if gap < wider else f'{nf} lower'
    fb = sum(1 for x in fast if x < min(slow)); sa = sum(1 for x in slow if x > max(fast))
    return dict(ma=ma, mb=mb, gap=gap, ra=ra, rb=rb, wider=wider, call=call, nf=nf, ns=ns, fb=fb, fbn=len(fast), sa=sa, san=len(slow), minfast=min(fast), maxfast=max(fast), minslow=min(slow), maxslow=max(slow))

def inband(m):
    return D('16.7') <= m <= D('17.3')
def frame_call(A, B, na, nb):
    ma, mb = A['median'], B['median']
    if ma < D('16.7') or mb < D('16.7'):
        return f'{na if ma<mb else nb} lower median' if ma!=mb else 'equal medians'
    if inband(ma) and inband(mb):
        pg = abs(A['p95']-B['p95']); sg = abs(A['slow']-B['slow'])
        if pg < 1 and sg < 10: return 'tie'
        if A['p95'] != B['p95']: return f"{na if A['p95']<B['p95'] else nb} lower p95"
        if A['slow'] != B['slow']: return f"{na if A['slow']<B['slow'] else nb} lower slow count"
        return 'tie (p95 and slow equal)'
    return 'outside rule bands'

cells_lat = [('select-all-cpu1','select-all'), ('select-all-cpu4','select-all'), ('field-edit-s500-cpu1','field-edit'), ('drag-fanout-s500-cpu4','drag-fanout')]
for cell, key in cells_lat:
    print(f'=== {cell}')
    data = {}
    for app in ['react','hotwire','hotwire-actions']:
        for cond in ['stock','patched']:
            for rep in [1,2]:
                t = load(cell, rep, cond, app)
                if t is None: print('MISSING', cell, rep, cond, app); continue
                s = samples(t, key)
                data[(app,cond,rep)] = (s, val(t, key+' median ms'), val(t, key+' p95 ms'))
                print(f'  {app:16s} {cond:8s} rep{rep}: printed median {val(t, key+" median ms")} p95 {val(t, key+" p95 ms")} samples {len(s)} failures {val(t, key+" failures")} min {min(s)} max {max(s)}')
    for app in ['hotwire','hotwire-actions']:
        for label, reps in [('rep1',[1]),('rep2',[2]),('pooled',[1,2])]:
            if not all((app,c,r) in data for c in ['stock','patched'] for r in reps): continue
            a = sum([data[(app,'stock',r)][0] for r in reps], [])
            b = sum([data[(app,'patched',r)][0] for r in reps], [])
            c = lat_call(a, b, 'stock', 'patched')
            print(f"  {app} stock vs patched [{label}]: stock median {c['ma']} patched median {c['mb']} gap {c['gap']}; stock range {c['ra']} patched range {c['rb']} wider {c['wider']}; {c['call']}. overlap toward lower median: {c['nf']} below {c['ns']} min {c['minslow']} = {c['fb']}/{c['fbn']}; {c['ns']} above {c['nf']} max {c['maxfast']} = {c['sa']}/{c['san']}")
    for label, reps in [('rep1',[1]),('rep2',[2]),('pooled',[1,2])]:
        for cond in ['stock','patched']:
            if not all((app,cond,r) in data for app in ['react','hotwire','hotwire-actions'] for r in reps): continue
            g = lambda app: sum([data[(app,cond,r)][0] for r in reps], [])
            for other in ['hotwire','hotwire-actions']:
                c = lat_call(g('react'), g(other), 'react', other+'-'+cond)
                print(f"  react vs {other}-{cond} [{label}]: react median {median(g('react'))} {other} median {median(g(other))} gap {c['gap']}; wider {c['wider']}; {c['call']}. overlap: {c['nf']} below {c['ns']} min = {c['fb']}/{c['fbn']}; {c['ns']} above {c['nf']} max = {c['sa']}/{c['san']}")
        if all(('react','stock',r) in data and ('react','patched',r) in data for r in reps):
            a = sum([data[('react','stock',r)][0] for r in reps], []); b = sum([data[('react','patched',r)][0] for r in reps], [])
            c = lat_call(a,b,'react-in-stock-blocks','react-in-patched-blocks')
            print(f"  react control stock-blocks vs patched-blocks [{label}]: {c['ma']} vs {c['mb']} gap {c['gap']} wider {c['wider']} {c['call']}")

for panel in ['mounted','unmounted']:
    cell=f'frames-s500-cpu4-{panel}'
    print(f'=== {cell}')
    data={}
    for app in ['react','hotwire','hotwire-actions']:
        for cond in ['stock','patched']:
            for rep in [1,2]:
                t = load(cell, rep, cond, app)
                if t is None: print('MISSING', cell, rep, cond, app); continue
                d = dict(median=D(val(t,'frame median ms')), p95=D(val(t,'frame p95 ms')), slow=int(val(t,'frame slow (>20ms) count')))
                data[(app,cond,rep)] = d
                print(f"  {app:16s} {cond:8s} rep{rep}: median {d['median']} p95 {d['p95']} slow {d['slow']} completed {val(t,'frame runs completed')} failures {val(t,'frame failures')}")
    for app in ['hotwire','hotwire-actions']:
        for rep in [1,2]:
            if (app,'stock',rep) in data and (app,'patched',rep) in data:
                A, B = data[(app,'stock',rep)], data[(app,'patched',rep)]
                print(f"  {app} stock vs patched rep{rep}: p95 {A['p95']} vs {B['p95']} (gap {abs(A['p95']-B['p95'])}); slow {A['slow']} vs {B['slow']} (gap {abs(A['slow']-B['slow'])}); medians {A['median']} vs {B['median']}; call: {frame_call(A,B,'stock','patched')}")
    for rep in [1,2]:
        for cond in ['stock','patched']:
            for other in ['hotwire','hotwire-actions']:
                if ('react',cond,rep) in data and (other,cond,rep) in data:
                    A, B = data[('react',cond,rep)], data[(other,cond,rep)]
                    print(f"  react vs {other}-{cond} rep{rep}: p95 {A['p95']} vs {B['p95']} (gap {abs(A['p95']-B['p95'])}); slow {A['slow']} vs {B['slow']} (gap {abs(A['slow']-B['slow'])}); medians {A['median']} vs {B['median']}; call: {frame_call(A,B,'react',other)}")
