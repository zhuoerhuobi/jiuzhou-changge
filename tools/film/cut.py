"""剪辑表：全片的镜头次序、长短、进入方式、旁白落点、音效与底乐。格式见 edit.py。
规矩：诏令（印）一律硬切，印落下时底乐停；没有令的地方用叠化，让日子连着过。"""
T10 = [(round((0.5 + 0.4 * i) * 1.5, 2), 'tick', 0.5) for i in range(10)]            # 十日：十记

CUT = [
    # 序：衣服穿在自己身上，穿什么却不全由自己
    dict(shot='s00:0-1', dur=5.0, into=('dip', 1.2), mus='table', mus_at=0.8, say=[(2.2, 'a1')]),
    dict(shot='s00:0-2', dur=5.0, say=[(0.8, 'a2')], sfx=[(1.4, 'swish', 0.4), (2.4, 'snip', 0.5), (4.2, 'stamp', 0.35)]),
    dict(shot='s00:0-3', dur=4.6, say=[(0.8, 'a3')], sfx=[(0.0, 'bell', 0.6), (1.6, 'wind', 0.8, 2.6)]),
    # 一 衣服让人一眼看出你是谁
    dict(shot='s01:1-1', dur=4.0, say=[(0.6, 'b1')], sfx=[(0.5, 'snip'), (1.1, 'snip', 0.7), (2.9, 'paper')]),
    dict(shot='s01:1-2', dur=3.6, into=('x', 0.7), warp=[(0, 0.7), (3.6, 4.3)], mus='rite'),
    dict(shot='s01:1-3', dur=7.0, into=('x', 0.8), say=[(0.8, 'b2')]),
    dict(shot='s01:1-4', dur=8.6, say=[(2.0, 'b3')], sfx=[(2.0, 'bell2', 0.7)]),
    #   ……也看出你是哪一边的人
    dict(shot='s03:3-1', dur=9.2, into=('dip', 0.6), warp=[(0, 0), (1.2, 1.2), (6.4, 1.4), (7.4, 2.4), (9.2, 2.6)], mus='table', say=[(0.5, 'd1'), (4.2, 'd2')]),
    dict(shot='s03:3-1', dur=5.6, zoom=(960, 620, 1.3, 1.42), warp=[(0, 2.6), (0.8, 2.8), (2.0, 4.0), (5.6, 6.0)], say=[(0.9, 'd4')], sfx=[(0.8, 'low', 0.5)]),
    # 二 第一道令：为了打仗，改穿“他们”的衣服
    dict(shot='s03:3-2', dur=4.2, into=('x', 0.6), mus='north', say=[(0.8, 'e1')], sfx=[(0.2, 'gallop', 0.8, 4.0)]),
    dict(shot='s03:3-3', dur=4.4, sfx=[(1.7, 'arrow', 0.8)]),
    dict(shot='s03:3-4', dur=3.2, mus=None, say=[(0.5, 'e3')], sfx=[(0.9, 'stamp', 1.0)]),
    dict(shot='s03:3-5', dur=9.0, warp=[(0, 0), (5.5, 5.5), (9.0, 7.0)], mus='north', mus_at=0.6, say=[(3.9, 'e4')], sfx=[(3.2, 'swish', 0.4)]),
    dict(shot='s03:3-2', dur=5.2, zoom=(960, 560, 1.15, 1.25), warp=[(0, 1.4), (5.2, 5.4)], say=[(0.4, 'e5')], sfx=[(0.0, 'gallop', 1.0, 5.2)]),
    dict(shot='s03:3-6', dur=4.4, say=[(0.5, 'e6')]),
    dict(shot='s04:4-1', dur=4.8, into=('x', 0.6), sfx=[(1.0, 'swish', 0.4)]),
    # 三 反过来的一道令：管得住朝廷，管不住日子
    dict(shot='s05:5-1', dur=7.4, into=('dip', 0.6), say=[(0.8, 'f1')], sfx=[(0.0, 'wind', 1.0, 7.4), (0.3, 'gallop', 0.6, 7.0)]),
    dict(shot='s05:5-3', dur=10.8, into=('x', 0.6), warp=[(0, 0), (6.72, 1.42), (7.0, 1.7), (10.8, 4.0)], zoom=(960, 520, 1.0, 1.1), mus=None, mus_at=6.8,
         say=[(0.5, 'f2'), (6.5, 'f2b')], sfx=[(7.0, 'stamp', 1.0)]),
    dict(shot='s05:5-4', dur=4.0, mus='north', mus_at=0.6, say=[(0.5, 'f2c')], sfx=[(0.9 + 0.45 * i, 'swish', 0.35) for i in range(4)]),
    dict(shot='s05:5-5', dur=8.4, into=('x', 0.5), say=[(0.5, 'f3')], sfx=[(0.0, 'wind', 0.5, 8.4), (4.4, 'swish', 0.3)]),
    dict(shot='s05:5-6', dur=5.6, into=('x', 0.8), say=[(0.7, 'f4')]),
    # 四 没人下令的变化
    dict(shot='s06:6-1', dur=11.0, into=('dip', 0.6), warp=[(0, 0), (11.0, 8.0)], mus='tang', mus_at=4.0, say=[(0.6, 'g1'), (4.2, 'g2')]),
    dict(shot='s06:6-2', dur=2.4, say=[(0.4, 'g3')]),
    dict(shot='s06:6-3', dur=4.8, into=('x', 0.7), warp=[(0, 1.0), (4.8, 5.9)], say=[(2.7, 'g4')]),
    dict(shot='s06:6-4', dur=2.6, mus=None, sfx=[(0.9, 'stamp', 1.0)]),
    dict(shot='s06:6-5', dur=5.4, warp=[(0, 0.9), (2.2, 4.75), (3.0, 5.0), (4.0, 5.9), (5.4, 7.0)], mus='tang', mus_at=2.2, sfx=[(0.2 + 0.4 * i, 'swish', 0.3) for i in range(5)]),
    # 五 她：一松一紧
    dict(shot='s07:7-1', dur=10.9, into=('x', 1.0), say=[(0.5, 'h1'), (4.8, 'h2')], sfx=[(0.0, 'walkhorse', 0.5, 10.9)]),
    dict(shot='s07:7-1', dur=11.5, warp=[(0, 10.9), (11.5, 22.4)], zoom=(760, 430, 1.35, 1.45), say=[(0.5, 'h3'), (6.7, 'h4')],
         sfx=[(0.0, 'walkhorse', 0.5, 11.5), (0.0, 'swish', 0.4), (6.7, 'swish', 0.4)]),
    dict(shot='s07:7-2', dur=5.0, say=[(0.5, 'h5')], sfx=[(0.0, 'walkhorse', 0.5, 4.6), (2.4, 'swish', 0.5)]),
    dict(shot='s07:7-3', dur=7.0, mus='ride', sfx=[(0.0, 'gallop', 1.0, 7.0), (2.3, 'tick', 0.8)]),
    dict(shot='s07:7-4', dur=9.6, warp=[(0, 0), (3.8, 3.8), (9.0, 6.8), (9.6, 7.0)], mus=None, mus_at=1.0, say=[(2.4, 'h6')], sfx=[(0.0, 'gallop', 0.6, 2.5), (1.2, 'low', 0.9), (3.8, 'paper', 0.3)]),
    # 六 那条线一直在移动
    dict(shot='s08:8-1', dur=11.2, into=('dip', 0.8), warp=[(0, 0), (6.4, 2.2), (11.2, 5.0)], mus='song', say=[(0.8, 'i1'), (6.8, 'i2b')]),
    dict(shot='s08:8-2', dur=13.0, into=('x', 0.8), warp=[(0, 0), (7.0, 6.2), (13.0, 8.0)], say=[(1.0, 'i3'), (8.6, 'i4')]),
    # 七 想把线画回去的一道令
    dict(shot='s09:9-2', dur=8.2, into=('dip', 0.6), warp=[(0, 0), (8.2, 6.0)], mus='feast', say=[(0.5, 'k1'), (3.8, 'k1b')]),
    dict(shot='s10:10-1', dur=3.2, mus=None, sfx=[(0.9, 'stamp', 1.0)]),
    dict(shot='s10:10-2', dur=7.0, mus='ming', mus_at=0.7, say=[(1.8, 'k2')], sfx=[(0.7, 'swish', 0.5), (2.0, 'tick', 0.4)]),
    dict(shot='s10:10-4', dur=8.4, into=('x', 0.8), mus='plum', say=[(0.8, 'k3')]),
    # 八 最严厉的一道令
    dict(shot='s11:11-1', dur=5.6, warp=[(0, 0), (1.62, 0.72), (1.9, 1.0), (3.6, 2.0), (4.5, 2.9), (5.6, 4.0)], mus=None, say=[(0.3, 'l1')], sfx=[(1.9, 'stamp', 1.2), (3.8, 'scrape', 0.4)]),
    dict(shot='s11:11-2', dur=8.2, warp=[(0, 0), (6.6, 4.4), (8.2, 5.0)], mus='qing', say=[(0.4, 'l2'), (5.6, 'l3')], sfx=T10),
    dict(shot='s11:11-3', dur=8.6, into=('x', 0.8), mus=None, sfx=[(0.9, 'paper', 0.3)] + [(3.4 + 0.7 * i, 'scrape', 0.6) for i in range(5)]),
    dict(shot='s11:11-4', dur=5.2, mus='qing', say=[(0.6, 'l4')], sfx=[(0.8, 'low', 0.6)] + [(1.5 + 0.42 * i, 'tick', 0.3) for i in range(5)]),
    dict(shot='s11:11-5', dur=16.6, into=('x', 0.6), say=[(0.9, 'l5'), (7.8, 'l6'), (10.7, 'l7')]),
    # 尾
    dict(shot='s12:12-1', dur=12.4, into=('dip', 0.8), warp=[(0, 0), (3.0, 0.6), (5.6, 2.2), (7.6, 3.9), (9.2, 5.3), (12.4, 6.0)], say=[(0.4, 'm1'), (9.2, 'm2')], sfx=[(7.6, 'snip', 1.0)]),
    dict(shot='s12:12-2', dur=11.8, into=('x', 0.9), warp=[(0, 0), (7.0, 7.0), (11.0, 7.6), (11.8, 8.0)], mus='coda', say=[(1.0, 'm3'), (8.5, 'm4')]),
    dict(shot='s12:12-3', dur=7.0, warp=[(0, 0), (1.6, 1.4), (2.6, 2.4), (5.6, 3.4), (6.4, 4.0)], sfx=[(6.0, 'pluck', 0.5)]),
]
