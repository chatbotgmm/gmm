"""새 규칙 0.1 초안을 숫자로 돌려 보는 간단한 계산기.

쓰는 법: python3 tools/rules_sim.py
화면이 없고, 사람이 아니라 정해진 요령(아래 choose)으로 움직이는 가상의 플레이어가 순찰을 돈다.
증강체·가게·사건·합체는 넣지 않았다. 숫자의 크기를 가늠하는 용도이며 재미를 재지는 못한다.
"""
import json, random, statistics, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
UNITS = json.load(open(os.path.join(HERE, '..', 'docs', 'battle-data', 'units.json'), encoding='utf-8'))['units']
ELEMS = ['NORMAL', 'FIRE', 'WATER', 'LIGHTNING', 'ICE', 'NATURE', 'HOLY', 'DARK']
MULT = {'weak': 1.5, 'normal': 1.0, 'resist': 0.5, 'immune': 0.0}

# ── 고칠 수 있는 숫자 ──
P = dict(
    energy_start=2, energy_gain=2, energy_max=6,
    basic=6, s1=(10, 2), s2=(15, 3), cover=(9, 2),       # (위력, 기력)
    brace_block=6, brace_energy=1,                         # 버티기
    weak_energy=1,                                         # 약점을 찌르면 기력 +1
    switch_block=0,
    promo_every=2, promo_hp=0.08, promo_power=1,           # 승진: 2승마다
    foe_hp=(24, 9), foe_hit=(4, 2), foe_big=(8, 3),       # (기본, 구역마다 더함)
    elite_hp=1.5, boss_hp=2.3, boss_hit=1.25,
    rest_heal=0.4, rest_revive=0.5, after_fight_heal=0.1,
)

def new_stats(u):
    old = u['levelOneStats']
    return dict(hp=round(30 + old['hp'] / 8), speed={10: 1, 18: 2, 24: 3}.get(old['speed'], 2))

def elems_of(u):
    s = sorted(ELEMS, key=lambda e: -u['suitability'][e])
    return s[0], s[1]

def make_gull(u):
    st = new_stats(u); main, second = elems_of(u)
    return dict(u=u, name=u['name'], maxhp=st['hp'], hp=st['hp'], speed=st['speed'], energy=0, block=0, bonus=0,
                skills=[('기본', 'NORMAL', P['basic'], 0), ('주력1', main, *P['s1']), ('주력2', main, *P['s2']), ('보조', second, *P['cover'])])

def make_foe(u, zone, kind):
    st = new_stats(u); main, second = elems_of(u)
    hp = P['foe_hp'][0] + P['foe_hp'][1] * zone
    hit = P['foe_hit'][0] + P['foe_hit'][1] * zone
    big = P['foe_big'][0] + P['foe_big'][1] * zone
    if kind == 'elite': hp *= P['elite_hp']
    if kind == 'boss': hp *= P['boss_hp']; hit *= P['boss_hit']; big *= P['boss_hit']
    # 행동 순서가 정해져 있고 화면에 보인다: 치기, 보조 원소 치기, 크게 치기
    return dict(u=u, name=u['name'], maxhp=round(hp), hp=round(hp), speed=st['speed'], block=0,
                pattern=[(main, round(hit)), (second, round(hit)), (main, round(big))], step=0)

def hit(power, elem, target):
    """(피해, 반사 여부, 상성). 막기는 여기서 빼지 않는다."""
    d = target['u']['defense'][elem]
    if d == 'reflect': return power, True, d
    return int(power * MULT[d]), False, d

def choose(team, active, foe, known):
    """가상의 플레이어. known: 수첩에 적힌 (적 id, 원소) 모음."""
    elem, power = foe['pattern'][foe['step'] % 3]
    incoming, _, _ = hit(power, elem, active)
    # 1) 크게 맞을 차례이고, 덜 맞는 동료가 있으면 교체
    best_sw, best_val = None, incoming
    for g in team:
        if g is active or g['hp'] <= 0: continue
        v, _, _ = hit(power, elem, g)
        if v < best_val: best_sw, best_val = g, v
    if best_sw is not None and incoming - best_val >= 6 and incoming >= 0.25 * active['hp']:
        return ('switch', best_sw)
    # 2) 가장 아픈 기술(수첩에 없는 상성은 보통으로 친다)
    def expect(sk, who=None, free=False):
        who = who or active
        _, e, pw, cost = sk
        if cost > who['energy'] and not free: return -1
        pw += who['bonus'] if cost > 0 else 0
        d = foe['u']['defense'][e] if (foe['u']['id'], e) in known else 'normal'
        if d == 'reflect': return -pw
        return pw * MULT[d] + (2 if d == 'weak' else 0)
    sk = max(active['skills'], key=expect)
    # 2-1) 수첩에 약점이 적혀 있고, 그 약점을 찌를 동료가 대기 중이면 내보낸다(지금 선두가 못 찌를 때만)
    mine = max(expect(k, active, True) for k in active['skills'])
    for g in team:
        if g is active or g['hp'] <= 0: continue
        theirs = max(expect(k, g, True) for k in g['skills'])
        if theirs >= mine * 1.4 and foe['hp'] > expect(sk) * 2 and hit(power, elem, g)[0] <= incoming + 3:
            return ('switch', g)
    # 3) 쓰러뜨릴 수 없고 크게 맞을 차례면 버티기
    if incoming >= 10 and expect(sk) < foe['hp'] and incoming - P['brace_block'] < active['hp'] <= incoming:
        return ('brace', None)
    return ('skill', sk)

def fight(team, foes, known, learn=True):
    """이기면 턴 수, 지면 None."""
    for g in team: g['energy'] = P['energy_start']; g['block'] = 0
    active = next(g for g in team if g['hp'] > 0)
    turns = 0
    for foe in foes:
        while foe['hp'] > 0:
            turns += 1
            if turns > 60: return None
            active['energy'] = min(P['energy_max'], active['energy'] + P['energy_gain'])
            act = choose(team, active, foe, known)
            def player():
                nonlocal active
                if act[0] == 'switch':
                    act[1]['energy'] = max(act[1]['energy'], active['energy'] - 1); active = act[1]; active['block'] = P['switch_block']
                elif act[0] == 'brace':
                    active['block'] = P['brace_block']; active['energy'] = min(P['energy_max'], active['energy'] + P['brace_energy'])
                else:
                    _, e, pw, cost = act[1]; active['energy'] -= cost
                    pw += active['bonus'] if cost > 0 else 0
                    dmg, refl, d = hit(pw, e, foe)
                    if learn: known.add((foe['u']['id'], e))
                    if refl: active['hp'] -= min(active['hp'], dmg)
                    else:
                        foe['hp'] -= min(foe['hp'], dmg)
                        if d == 'weak': active['energy'] = min(P['energy_max'], active['energy'] + P['weak_energy'])
            def enemy():
                if foe['hp'] <= 0 or active['hp'] <= 0: return
                elem, power = foe['pattern'][foe['step'] % 3]; foe['step'] += 1
                dmg, refl, _ = hit(power, elem, active)
                if refl: foe['hp'] -= min(foe['hp'], dmg)
                else:
                    dmg = max(0, dmg - active['block']); active['hp'] -= min(active['hp'], dmg)
            # 교체와 버티기는 늘 먼저, 나머지는 속도순(같으면 내가 먼저)
            first = act[0] != 'skill' or active['speed'] >= foe['speed']
            (player(), enemy()) if first else (enemy(), player())
            active['block'] = 0
            if active['hp'] <= 0:
                alive = [g for g in team if g['hp'] > 0]
                if not alive: return None
                active = alive[0]
    return turns

ZONE = ['fight', 'fight', 'join', 'fight', 'elite', 'rest', 'fight', 'boss']   # 구역 하나의 칸(갈림길은 넣지 않음)

def run(rng, notebook_full):
    pool = UNITS[:]
    known = set((u['id'], e) for u in UNITS for e in ELEMS) if notebook_full else set()
    team = [make_gull(UNITS[0]), make_gull(rng.choice(pool[1:]))]   # 갈매미맨 + 고른 한 마리로 출발
    wins, log = 0, []
    for zone in (1, 2, 3):
        for node in ZONE:
            if node == 'join':
                if len(team) < 3: team.append(make_gull(rng.choice(pool)))
                continue
            if node == 'rest':
                down = [g for g in team if g['hp'] <= 0]
                if down: down[0]['hp'] = round(down[0]['maxhp'] * P['rest_revive'])
                else:
                    for g in team: g['hp'] = min(g['maxhp'], g['hp'] + round(g['maxhp'] * P['rest_heal']))
                continue
            n = 1 if node != 'fight' else rng.choice([1, 2])
            foes = [make_foe(rng.choice(pool), zone, node) for _ in range(n)]
            before = sum(max(0, g['hp']) for g in team)
            t = fight(team, foes, known)
            if t is None: return dict(win=False, zone=zone, log=log)
            log.append((node, t, before - sum(max(0, g['hp']) for g in team), sum(g['maxhp'] for g in team)))
            wins += 1
            for g in team:
                if g['hp'] > 0: g['hp'] = min(g['maxhp'], g['hp'] + round(g['maxhp'] * P['after_fight_heal']))
            if wins % P['promo_every'] == 0:
                for g in team:
                    add = round(g['maxhp'] * P['promo_hp']); g['maxhp'] += add
                    if g['hp'] > 0: g['hp'] += add
                    g['bonus'] += P['promo_power']
            if len(team) < 3 and node == 'elite': team.append(make_gull(rng.choice(pool)))
    return dict(win=True, zone=3, log=log)

def report(n=4000, seed=1):
    for full in (False, True):
        rng = random.Random(seed); rs = [run(rng, full) for _ in range(n)]
        logs = [x for r in rs for x in r['log']]
        def med(kind): 
            v = [t for k, t, _, _ in logs if k == kind]; return statistics.median(v) if v else None
        loss = statistics.mean(l / m for _, _, l, m in logs)
        died = [r['zone'] for r in rs if not r['win']]
        print('수첩', '가득' if full else '빈 채', '| 성공률 %.1f%%' % (100 * sum(r['win'] for r in rs) / n),
              '| 턴 가운데값 싸움 %s 정예 %s 두목 %s' % (med('fight'), med('elite'), med('boss')),
              '| 싸움마다 잃는 체력 %.1f%%' % (100 * loss),
              '| 끝난 구역 1:%d 2:%d 3:%d' % tuple(died.count(z) for z in (1, 2, 3)))

if __name__ == '__main__':
    report()
