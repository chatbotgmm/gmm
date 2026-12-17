"""새 규칙 0.1 초안을 숫자로 돌려 보는 간단한 계산기.

쓰는 법: python3 tools/make_new_units.py  (60종 자료 만들기)
        python3 tools/rules_sim.py        (순찰 4,000번 × 2)
화면이 없고, 사람이 아니라 정해진 요령(아래 choose)으로 움직이는 가상의 플레이어가 순찰을 돈다.
증강체·가게·사건·합체·살피기·아이템은 넣지 않았다. 숫자의 크기를 가늠하는 용도이며 재미를 재지는 못한다.
"""
import json, random, statistics, os, collections

HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', 'docs', 'battle-data')
UNITS = json.load(open(os.path.join(D, 'new-units.json'), encoding='utf-8'))['units']
_S = json.load(open(os.path.join(D, 'new-skills.json'), encoding='utf-8'))
SKILLS = _S['skills']; BASIC = dict(_S['basic'], kind='basic', id='basic')
for k, v in SKILLS.items(): v['id'] = k
ELEMS = ['NORMAL', 'FIRE', 'WATER', 'LIGHTNING', 'ICE', 'NATURE', 'HOLY', 'DARK']
MULT = {'weak': 1.5, 'normal': 1.0, 'resist': 0.5, 'immune': 0.0}
ATTACKS = ('basic', 'strike', 'big', 'pierce', 'combo', 'expose')

# ── 고칠 수 있는 숫자 ──
P = dict(
    energy_start=2, energy_gain=2, energy_max=6,
    brace_block=6, brace_energy=1, weak_energy=1,
    promo_every=2, promo_hp=0.08, promo_power=1,           # 승진: 2승마다
    foe_hp=(24, 8), foe_hit=(3, 2), foe_big=(8, 3),        # (기본, 구역마다 더함)
    foe_block=8, elite_hp=1.5, boss_hp=2.3, boss_hit=1.25,
    rest_heal=0.4, rest_revive=0.5, after_fight_heal=0.1,
)

def make_gull(u):
    return dict(u=u, maxhp=u['hp'], hp=u['hp'], speed=u['speed'], energy=0, block=0, bonus=0, charged=False,
                skills=[BASIC] + [SKILLS[k] for k in u['skills']])

def make_foe(u, zone, kind):
    hp = P['foe_hp'][0] + P['foe_hp'][1] * zone
    hit_ = P['foe_hit'][0] + P['foe_hit'][1] * zone
    big = P['foe_big'][0] + P['foe_big'][1] * zone
    if kind == 'elite': hp *= P['elite_hp']
    if kind == 'boss': hp *= P['boss_hp']; hit_ *= P['boss_hit']; big *= P['boss_hit']
    a, b, g, B = (u['main'], round(hit_)), (u['second'], round(hit_)), ('GUARD', 0), (u['main'], round(big))
    # 행동 순서가 정해져 있고 화면에 보인다
    pattern = {'fight': [a, b, B], 'elite': [a, g, B], 'boss': [a, b, g, B]}[kind]
    return dict(u=u, maxhp=round(hp), hp=round(hp), speed=u['speed'], block=0, mark=0, pattern=pattern, step=0)

def intent(foe, ahead=0): return foe['pattern'][(foe['step'] + ahead) % len(foe['pattern'])]

def hit(power, elem, target):
    """(피해, 반사 여부, 상성). 막기는 여기서 빼지 않는다."""
    d = target['u']['affinity'][elem]
    if d == 'reflect': return power, True, d
    return int(power * MULT[d]), False, d

def incoming(foe, g, ahead=0):
    e, pw = intent(foe, ahead)
    return 0 if e == 'GUARD' else hit(pw, e, g)[0]

def power_of(g, sk):
    pw = sk['power'] + (g['bonus'] if sk['cost'] > 0 else 0)
    return pw * 2 if g['charged'] and sk['kind'] != 'basic' else pw

def expect(g, sk, foe, known, free=False, foe_blocks=False):
    """수첩에 적힌 것만 믿고 어림한 피해. 쓸 수 없으면 -1."""
    if sk['kind'] not in ATTACKS or (sk['cost'] > g['energy'] and not free): return -1
    d = foe['u']['affinity'][sk['element']] if (foe['u']['id'], sk['element']) in known else 'normal'
    if d == 'reflect': return -power_of(g, sk)
    v = power_of(g, sk) * MULT[d] + foe['mark']
    if foe_blocks and sk['kind'] != 'pierce': v = max(0, v - P['foe_block'])
    return v + (2 if d == 'weak' else 0) + (sk.get('mark', 0) * 0.8)

def best_receiver(team, active, foe, ahead):
    cands = [g for g in team if g is not active and g['hp'] > 0]
    return min(cands, key=lambda g: incoming(foe, g, ahead)) if cands else None

def choose(team, active, foe, known):
    """가상의 플레이어."""
    inc = incoming(foe, active); foe_blocks = intent(foe)[0] == 'GUARD'
    has = {s['kind']: s for s in active['skills'] if s['cost'] <= active['energy']}
    atk = max(active['skills'], key=lambda s: expect(active, s, foe, known, foe_blocks=foe_blocks))
    can_kill = expect(active, atk, foe, known, foe_blocks=foe_blocks) >= foe['hp'] and active['speed'] >= foe['speed']
    # 1) 크게 맞을 차례이고, 덜 맞는 동료가 있으면 교체
    r = best_receiver(team, active, foe, 0)
    if r and not can_kill and inc - incoming(foe, r) >= 6 and inc >= 0.25 * active['hp']: return ('switch', r)
    # 2) 수첩에 약점이 적혀 있고 그 약점을 찌를 동료가 대기 중이면 내보낸다
    mine = max(expect(active, s, foe, known, True) for s in active['skills'])
    for g in team:
        if g is active or g['hp'] <= 0: continue
        if max(expect(g, s, foe, known, True) for s in g['skills']) >= mine * 1.4 and foe['hp'] > mine * 2 and incoming(foe, g) <= inc + 3:
            return ('switch', g)
    if not can_kill:
        # 3) 크게 맞을 차례면 막는다
        if 'guard' in has and inc >= 8 and inc >= 0.2 * active['hp']: return ('skill', has['guard'])
        if inc >= 10 and inc - P['brace_block'] < active['hp'] <= inc: return ('brace', None)
        # 4) 덜 맞는 차례에 다친 동료를 돌본다
        hurt = [g for g in team if g is not active and 0 < g['hp'] < 0.5 * g['maxhp']]
        if 'care' in has and hurt and inc <= 0.15 * active['hp']: return ('skill', has['care'])
        # 5) 상대가 막는 차례이거나 기력이 모자라면 기를 모은다
        if 'charge' in has and not active['charged'] and (foe_blocks or (inc <= 0.15 * active['hp'] and active['energy'] < 3)):
            return ('skill', has['charge'])
    return ('skill', atk)

def fight(team, foes, known):
    """이기면 턴 수, 지면 None."""
    for g in team: g['energy'] = P['energy_start']; g['block'] = 0; g['charged'] = False
    active = next(g for g in team if g['hp'] > 0); turns = 0
    for foe in foes:
        while foe['hp'] > 0:
            turns += 1
            if turns > 80: return None
            active['energy'] = min(P['energy_max'], active['energy'] + P['energy_gain'])
            act = choose(team, active, foe, known); USED[act[1]['kind'] if act[0] == 'skill' else act[0]] += 1
            foe['block'] = P['foe_block'] if intent(foe)[0] == 'GUARD' else 0      # 적의 막기도 먼저 선다
            def switch_to(g):
                nonlocal active
                g['energy'] = max(g['energy'], active['energy'] - 1); active['charged'] = False; active = g
            def player():
                kind, x = act
                if kind == 'switch': switch_to(x)
                elif kind == 'brace':
                    active['block'] = P['brace_block']; active['energy'] = min(P['energy_max'], active['energy'] + P['brace_energy'])
                else:
                    sk = x; active['energy'] -= sk['cost']
                    if sk['kind'] == 'guard': active['block'] = sk['block']
                    elif sk['kind'] == 'charge': active['charged'] = True
                    elif sk['kind'] == 'care':
                        t = min((g for g in team if g is not active and g['hp'] > 0), key=lambda g: g['hp'] / g['maxhp'], default=None)
                        if t: t['hp'] = min(t['maxhp'], t['hp'] + sk['heal'])
                    else:
                        dmg, refl, d = hit(power_of(active, sk), sk['element'], foe)
                        if sk['kind'] != 'basic': active['charged'] = False
                        known.add((foe['u']['id'], sk['element']))
                        if refl: active['hp'] -= min(active['hp'], dmg)
                        else:
                            if dmg > 0: dmg += foe['mark']; foe['mark'] = 0
                            if sk['kind'] != 'pierce': dmg = max(0, dmg - foe['block'])
                            foe['hp'] -= min(foe['hp'], dmg)
                            if d == 'weak': active['energy'] = min(P['energy_max'], active['energy'] + P['weak_energy'])
                            foe['mark'] += sk.get('mark', 0)
                        if sk['kind'] == 'combo' and active['hp'] > 0 and foe['hp'] > 0:
                            r = best_receiver(team, active, foe, 0 if active['speed'] >= foe['speed'] else 1)
                            if r and incoming(foe, r) < incoming(foe, active): switch_to(r)
            def enemy():
                if foe['hp'] <= 0 or active['hp'] <= 0: return
                e, pw = intent(foe); foe['step'] += 1
                if e == 'GUARD': return
                dmg, refl, _ = hit(pw, e, active)
                if refl: foe['hp'] -= min(foe['hp'], dmg)
                else: active['hp'] -= min(active['hp'], max(0, dmg - active['block']))
            # 교체·버티기·막기는 늘 먼저, 나머지는 속도순(같으면 내가 먼저)
            first = act[0] != 'skill' or act[1]['kind'] == 'guard' or active['speed'] >= foe['speed']
            (player(), enemy()) if first else (enemy(), player())
            active['block'] = 0
            if foe['hp'] <= 0 and intent(foe)[0] != 'GUARD': pass
            if active['hp'] <= 0:
                alive = [g for g in team if g['hp'] > 0]
                if not alive: return None
                active = alive[0]
    return turns

USED = collections.Counter()
ZONE = ['fight', 'fight', 'join', 'fight', 'elite', 'rest', 'fight', 'boss']   # 구역 하나의 칸(갈림길은 넣지 않음)
TIERS = {1: ['보통'], 2: ['보통', '희귀'], 3: ['희귀', '전설', '원형']}

def run(rng, notebook_full):
    known = set((u['id'], e) for u in UNITS for e in ELEMS) if notebook_full else set()
    pick = lambda zone: rng.choice([u for u in UNITS if u['tier'] in TIERS[zone]])
    team = [make_gull(UNITS[0]), make_gull(rng.choice([u for u in UNITS[1:] if u['tier'] == '보통']))]   # 갈매미맨 + 고른 한 마리
    wins, log = 0, []
    for zone in (1, 2, 3):
        for node in ZONE:
            if node == 'join':
                if len(team) < 3: team.append(make_gull(pick(zone)))
                continue
            if node == 'rest':
                down = [g for g in team if g['hp'] <= 0]
                if down: down[0]['hp'] = round(down[0]['maxhp'] * P['rest_revive'])
                else:
                    for g in team: g['hp'] = min(g['maxhp'], g['hp'] + round(g['maxhp'] * P['rest_heal']))
                continue
            foes = [make_foe(pick(zone), zone, node) for _ in range(1 if node != 'fight' else rng.choice([1, 2]))]
            before = sum(g['hp'] for g in team)
            t = fight(team, foes, known)
            if t is None: return dict(win=False, zone=zone, log=log)
            log.append((node, t, before - sum(g['hp'] for g in team), sum(g['maxhp'] for g in team)))
            wins += 1
            for g in team:
                if g['hp'] > 0: g['hp'] = min(g['maxhp'], g['hp'] + round(g['maxhp'] * P['after_fight_heal']))
            if wins % P['promo_every'] == 0:
                for g in team:
                    add = round(g['maxhp'] * P['promo_hp']); g['maxhp'] += add
                    if g['hp'] > 0: g['hp'] += add
                    g['bonus'] += P['promo_power']
    return dict(win=True, zone=3, log=log)

def report(n=4000, seed=1, quiet=False):
    out = []
    for full in (False, True):
        USED.clear(); rng = random.Random(seed); rs = [run(rng, full) for _ in range(n)]
        logs = [x for r in rs for x in r['log']]
        med = lambda kind: statistics.median([t for k, t, _, _ in logs if k == kind] or [0])
        loss = statistics.mean(l / m for _, _, l, m in logs); died = [r['zone'] for r in rs if not r['win']]
        rate = 100 * sum(r['win'] for r in rs) / n; out.append(rate)
        if quiet: continue
        tot = sum(USED.values())
        print('수첩', '가득' if full else '빈 채', '| 성공률 %.1f%%' % rate, '| 턴 가운데값 싸움 %g 정예 %g 두목 %g' % (med('fight'), med('elite'), med('boss')),
              '| 싸움마다 잃는 체력 %.1f%%' % (100 * loss), '| 끝난 구역 1:%d 2:%d 3:%d' % tuple(died.count(z) for z in (1, 2, 3)))
        print('   고른 행동 비율', ' '.join('%s %.0f%%' % (k, 100 * v / tot) for k, v in USED.most_common()))
    return out

if __name__ == '__main__':
    report()
