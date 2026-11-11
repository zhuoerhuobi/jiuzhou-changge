"""剪辑表：全片的镜头次序、长短、进入方式、旁白落点、音效与底乐。格式见 edit.py。
规矩：诏令（印）一律硬切，印落下时底乐停；没有令的地方用叠化，让日子连着过。"""
T10 = [(round((0.5 + 0.4 * i) * 6 / 4.4, 2), 'tick', 0.5) for i in range(10)]            # 十日：十记

CUT = [
    # 序 · 案
    dict(shot='s00:0-1', dur=5.0, into=('dip', 1.2), mus='table', mus_at=0.8, say=[(2.2, 'a1')]),
    dict(shot='s00:0-2', dur=5.0, say=[(1.5, 'a2')], sfx=[(1.4, 'swish', 0.4), (2.4, 'snip', 0.5), (4.2, 'stamp', 0.35)]),
    dict(shot='s00:0-3', dur=4.0, sfx=[(0.0, 'bell', 0.6), (1.6, 'wind', 0.8, 2.6)]),
    # 衣裳
    dict(shot='s01:1-1', dur=4.0, say=[(0.8, 'b1')], sfx=[(0.5, 'snip'), (1.1, 'snip', 0.7), (2.9, 'paper')]),
    dict(shot='s01:1-2', dur=4.0, mus='rite'),
    dict(shot='s01:1-3', dur=6.6, into=('x', 0.8), say=[(1.0, 'b2')]),
    dict(shot='s01:1-4', dur=7.2, say=[(2.2, 'b3')], sfx=[(2.0, 'bell2', 0.7)]),
    # 深衣
    dict(shot='s02:2-1', dur=5.4, into=('dip', 0.5), mus='table', say=[(0.4, 'c1')], sfx=[(0.2, 'swish', 0.4), (2.6, 'paper', 0.4)]),
    dict(shot='s02:2-2', dur=4.0, into=('x', 0.4), say=[(0.4, 'c2')], sfx=[(0.9 + 0.5 * i, 'tick', 0.2) for i in range(5)]),
    dict(shot='s02:2-3', dur=5.6, into=('x', 0.5), say=[(2.3, 'c3')]),
    dict(shot='s02:2-4', dur=13.0, into=('x', 0.6), warp=[(0, 0), (3.6, 2.0), (7.2, 5.8), (7.6, 6.0), (13.0, 11.0)],
         say=[(0.8, 'c4'), (4.6, 'c5'), (8.6, 'c6')], sfx=[(3.7, 'bell2', 0.3), (7.7, 'bell2', 0.3), (11.7, 'bell', 0.4)]),
    # 我们和他们；第一道令
    dict(shot='s03:3-1', dur=12.4, into=('dip', 0.6), warp=[(0, 0), (1.2, 1.2), (2.6, 1.4), (3.6, 2.4), (8.6, 2.8), (9.8, 4.0), (12.4, 6.0)],
         say=[(0.4, 'd1'), (5.2, 'd2')], sfx=[(8.7, 'low', 0.5)]),
    dict(shot='s03:3-2', dur=5.0, into=('x', 0.6), mus='north', say=[(1.8, 'd3')], sfx=[(0.2, 'gallop', 0.8, 4.8)]),
    dict(shot='s03:3-3', dur=4.6, say=[(0.4, 'd3b')], sfx=[(1.7, 'arrow', 0.8)]),
    dict(shot='s03:3-4', dur=3.2, mus=None, say=[(0.7, 'd4')], sfx=[(0.9, 'stamp', 1.0)]),
    dict(shot='s03:3-5', dur=7.0, mus='north', mus_at=0.6, say=[(3.7, 'd5')], sfx=[(3.2, 'swish', 0.4)]),
    dict(shot='s03:3-6', dur=5.6, say=[(1.0, 'd6')]),
    # 袍
    dict(shot='s04:4-1', dur=5.2, into=('dip', 0.5), mus='rite', say=[(0.6, 'e1')], sfx=[(1.0, 'swish', 0.4)]),
    # 北风；第二道令
    dict(shot='s05:5-1', dur=5.4, into=('dip', 0.6), mus='north', say=[(1.6, 'f1')], sfx=[(0.0, 'wind', 1.0, 5.4), (0.3, 'gallop', 0.6, 5.0)]),
    dict(shot='s05:5-3', dur=5.6, into=('x', 0.6), warp=[(0, 0), (3.8, 1.7), (5.6, 4.0)], mus=None, mus_at=3.6, say=[(0.5, 'f2')], sfx=[(3.8, 'stamp', 1.0)]),
    dict(shot='s05:5-4', dur=3.6, mus='north', mus_at=0.6, sfx=[(0.9 + 0.45 * i, 'swish', 0.35) for i in range(4)]),
    dict(shot='s05:5-5', dur=10.0, into=('x', 0.5), warp=[(0, 0), (4.5, 4.5), (6.8, 6.1), (10.0, 8.0)],
         say=[(0.6, 'f3'), (6.6, 'f4')], sfx=[(1.55, 'stamp', 0.5), (6.8, 'stamp', 0.5), (0.0, 'wind', 0.5, 10.0)]),
    dict(shot='s05:5-6', dur=4.8, into=('x', 0.8), say=[(1.0, 'f5')]),
    # 圆领；第三道令
    dict(shot='s06:6-1', dur=8.6, into=('dip', 0.6), mus='tang', mus_at=3.0, say=[(0.6, 'g1'), (4.3, 'g2')]),
    dict(shot='s06:6-2', dur=2.4),
    dict(shot='s06:6-3', dur=4.6, into=('x', 0.7), warp=[(0, 0.8), (4.6, 6.0)]),
    dict(shot='s06:6-4', dur=3.2, mus=None, say=[(0.5, 'g4')], sfx=[(0.9, 'stamp', 1.0)]),
    dict(shot='s06:6-5', dur=9.0, warp=[(0, 0.9), (2.0, 2.4), (3.0, 3.0), (5.0, 4.75), (5.6, 5.0), (6.6, 5.9), (9.0, 7.0)], mus='tang', mus_at=5.4, say=[(5.8, 'g5')]),
    # 她
    dict(shot='s07:7-1', dur=12.8, into=('x', 1.0), say=[(0.5, 'h1'), (2.3, 'h2'), (7.3, 'h3'), (10.3, 'h4')],
         sfx=[(0.0, 'walkhorse', 0.5, 12.8), (6.8, 'swish', 0.4), (9.9, 'swish', 0.4)]),
    dict(shot='s07:7-2', dur=4.4, say=[(0.7, 'h5')], sfx=[(0.0, 'walkhorse', 0.5, 4.0), (2.4, 'swish', 0.5)]),
    dict(shot='s07:7-3', dur=7.0, mus='ride', sfx=[(0.0, 'gallop', 1.0, 7.0), (2.3, 'tick', 0.8)]),
    dict(shot='s07:7-4', dur=7.6, mus=None, mus_at=1.0, say=[(2.6, 'h6')], sfx=[(0.0, 'gallop', 0.6, 2.5), (1.2, 'low', 0.9), (3.8, 'paper', 0.3)]),
    # 沈括的一句话
    dict(shot='s08:8-1', dur=9.0, into=('dip', 0.8), warp=[(0, 0), (5.0, 2.2), (9.0, 5.0)], mus='song', say=[(0.8, 'i1'), (5.2, 'i2')]),
    dict(shot='s08:8-2', dur=7.8, into=('x', 0.8), say=[(1.9, 'i3')]),
    dict(shot='s08:8-3', dur=7.4, into=('x', 0.7), say=[(0.9, 'i4'), (4.9, 'i5')]),
    # 各从其便
    dict(shot='s09:9-1', dur=8.0, into=('dip', 0.5), warp=[(0, 0), (2.0, 1.2), (5.6, 4.8), (8.0, 6.0)], mus='feast', say=[(0.5, 'j1')]),
    # 第四道令
    dict(shot='s10:10-1', dur=3.0, mus=None, say=[(0.5, 'k1')], sfx=[(0.9, 'stamp', 1.0)]),
    dict(shot='s10:10-2', dur=6.8, mus='ming', mus_at=0.7, say=[(2.3, 'k2')], sfx=[(0.7, 'swish', 0.5), (2.0, 'tick', 0.4)]),
    dict(shot='s10:10-4', dur=7.6, into=('x', 0.8), mus='plum', say=[(0.6, 'k4')]),
    # 第五道令
    dict(shot='s11:11-1', dur=4.4, mus=None, say=[(0.4, 'l1')], sfx=[(1.0, 'stamp', 1.2), (2.2, 'scrape', 0.4)]),
    dict(shot='s11:11-2', dur=7.4, warp=[(0, 0), (6.0, 4.4), (7.4, 5.0)], mus='qing', say=[(0.4, 'l2'), (4.0, 'l3')], sfx=T10),
    dict(shot='s11:11-3', dur=8.6, into=('x', 0.8), mus=None, sfx=[(0.9, 'paper', 0.3)] + [(3.4 + 0.7 * i, 'scrape', 0.6) for i in range(5)]),
    dict(shot='s11:11-4', dur=5.4, mus='qing', say=[(0.5, 'l4')], sfx=[(0.8, 'low', 0.6)] + [(1.5 + 0.42 * i, 'tick', 0.3) for i in range(5)]),
    dict(shot='s11:11-5', dur=16.6, into=('x', 0.6), say=[(0.9, 'l5'), (6.5, 'l6'), (11.0, 'l7'), (12.7, 'l8')]),
    # 尾
    dict(shot='s12:12-1', dur=8.4, into=('dip', 0.8), warp=[(0, 0), (2.2, 2.2), (5.5, 3.9), (8.4, 6.0)], say=[(0.4, 'm1')], sfx=[(5.5, 'snip', 1.0)]),
    dict(shot='s12:12-2', dur=9.4, into=('x', 0.9), warp=[(0, 0), (7.0, 7.0), (9.4, 8.0)], mus='coda', say=[(1.0, 'm2'), (7.5, 'm3')]),
    dict(shot='s12:12-3', dur=7.4, warp=[(0, 0), (1.6, 1.4), (2.6, 2.4), (5.8, 3.4), (6.6, 4.0)], say=[(1.9, 'm4')], sfx=[(6.2, 'pluck', 0.5)]),
]
