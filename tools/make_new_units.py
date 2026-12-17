"""예전 자료(docs/battle-data/units.json)의 이름·상성·역할을 바탕으로 새 규칙용 60종 자료를 만든다.

쓰는 법: python3 tools/make_new_units.py
만드는 것: docs/battle-data/new-skills.json, docs/battle-data/new-units.json, docs/new-units.md
정하는 규칙이 모두 이 파일 안에 있으므로, 규칙을 고치고 다시 돌리면 60종이 한꺼번에 바뀐다.
"""
import json, os, collections
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', 'docs', 'battle-data')
OLD = json.load(open(os.path.join(D, 'units.json'), encoding='utf-8'))['units']
ELEMS = ['NORMAL', 'FIRE', 'WATER', 'LIGHTNING', 'ICE', 'NATURE', 'HOLY', 'DARK']
KO = dict(NORMAL='일반', FIRE='불', WATER='물', LIGHTNING='번개', ICE='얼음', NATURE='자연', HOLY='성', DARK='어둠')
ROLE_ELEM = {v: k for k, v in KO.items()}; ROLE_ELEM['성술'] = 'HOLY'

# 종족: GameMaker 프로젝트 scr_util의 tribe_of에서 옮김(그 파일에 「검토안」이라고 적혀 있음)
TRIBE = dict(zip(['u%02d' % i for i in range(1, 61)], (
    '태초 태초 거인 수목 태초 정령 정령 망령 태초 정령 태초 해인 태초 정령 요정 정령 태초 요정 거인 해인 '
    '거인 야수 태초 용족 태초 수목 야수 해인 태초 야수 망령 용족 태초 수목 해인 야수 야수 천익 태초 요정 '
    '정령 망령 태초 수목 거인 야수 거인 정령 천익 야수 수목 망령 천익 정령 용족 태초 천익 거인 망령 용족').split()))
TIER = dict(COMMON='보통', UNCOMMON='보통', RARE='희귀', EPIC='희귀', LEGEND='전설', HIDDEN='전설',
            LIMITED='원형', TRANSCEND='원형', IMMORTAL='원형', ETERNAL='원형')

# ── 기술 36개: 원소 8가지 × 4종류 + 원소 없는 4개 ──
NAMES = dict(
    NORMAL=('출근 박치기', '야근 들이받기', '도장 꾹 찍기', '인수인계 한 방'),
    FIRE=('불똥 튀기기', '화끈한 마감', '용접 불꽃', '불씨 넘기기'),
    WATER=('물벼락', '밀물 밀어내기', '수압 쏘기', '물길 터 주기'),
    LIGHTNING=('찌릿 한 방', '벼락 결재', '누전 찌르기', '번개 교대'),
    ICE=('얼음 땡', '한파 주의보', '고드름 꽂기', '살얼음 교대'),
    NATURE=('해초 후려치기', '숲바람 몰아치기', '가시 박기', '씨앗 넘기기'),
    HOLY=('빛 비추기', '새벽 종소리', '빛줄기 꽂기', '등불 넘기기'),
    DARK=('그늘 치기', '한밤 덮치기', '그림자 꽂기', '어둠 속 교대'),
)
KINDS = [  # (종류, 한국어, 위력, 기력, 설명)
    ('strike', '타격', 10, 2, '때린다.'),
    ('big', '큰 타격', 15, 3, '세게 때린다.'),
    ('pierce', '꿰뚫기', 10, 3, '상대의 막기를 무시하고 때린다.'),
    ('combo', '연계', 8, 3, '때린 뒤 대기 중인 동료와 바로 교체한다.'),
]
SKILLS = {}
for e in ELEMS:
    for (kind, ko, power, cost, desc), name in zip(KINDS, NAMES[e]):
        SKILLS['%s_%s' % (e.lower(), kind)] = dict(name=name, kind=kind, kindName=ko, element=e, power=power, cost=cost, desc=desc)
SKILLS.update(
    guard=dict(name='방패 들기', kind='guard', kindName='막기', element=None, power=0, cost=1, block=10, desc='이번 턴 막기 10. 속도와 상관없이 먼저 한다.'),
    expose=dict(name='빈틈 찾기', kind='expose', kindName='빈틈 내기', element='NORMAL', power=4, cost=1, mark=5, desc='때리고, 상대가 다음에 받는 피해를 5 늘린다.'),
    charge=dict(name='기 모으기', kind='charge', kindName='모으기', element=None, power=0, cost=0, desc='이번 턴은 쉬고, 다음에 쓰는 기술의 위력이 2배가 된다.'),
    care=dict(name='간식 나눠 주기', kind='care', kindName='돌보기', element=None, power=0, cost=2, heal=8, desc='대기 중인 동료 가운데 가장 다친 동료의 체력을 8 회복한다.'),
)
# 종족마다 하나씩 붙는 보조 기술
TRIBE_SKILL = dict(태초='expose', 거인='guard', 수목='care', 정령='charge', 망령='pierce', 해인='combo', 요정='care', 야수='pierce', 용족='charge', 천익='combo')

# 규칙대로 만들면 다른 갈매미와 완전히 같아지는 경우만 손으로 정한다
KIT_OVERRIDE = dict(u39=['normal_pierce', 'holy_strike', 'expose'])   # 무명: 룬장인(u25)과 겹쳐서

def archetype(role):
    for key, a in (('기습', '기습'), ('고체력', '버팀'), ('집중술사', '술사'), ('근접술사', '근접'), ('균형', '균형')):
        if key in role: return a
    return '타격'

def build(u):
    sorted_e = sorted(ELEMS, key=lambda e: -u['suitability'][e])
    named = ROLE_ELEM.get(u['role'].split()[0])                 # 역할 이름에 원소가 있으면 그것이 주력
    main = named or sorted_e[0]
    second = next(e for e in sorted_e if e != main)
    a = archetype(u['role']); tribe = TRIBE[u['id']]; hp_old = u['levelOneStats']['hp']
    ts = TRIBE_SKILL[tribe]; ts = '%s_%s' % (main.lower(), ts) if ts in ('pierce', 'combo') else ts
    m, s = main.lower(), second.lower()
    kit = {
        '타격': [m + '_strike', m + '_big', ts],
        '술사': [m + '_big', s + '_strike', ts],
        '근접': [m + '_strike', m + '_combo', 'guard'],
        '버팀': [m + '_strike', 'guard', 'care'],
        '기습': [m + '_pierce', s + '_strike', 'expose'],
        '균형': [m + '_strike', s + '_strike', ts],
    }[a]
    # 겹치면 다른 것으로 바꾼다
    for alt in (ts, m + '_strike', s + '_strike', 'expose', 'guard'):
        if len(set(kit)) == 3: break
        dup = [k for k in kit if kit.count(k) > 1][0]; i = len(kit) - 1 - kit[::-1].index(dup)
        if alt not in kit: kit[i] = alt
    kit = KIT_OVERRIDE.get(u['id'], kit)
    speed = {'기습': 3, '근접': 3, '버팀': 1, '균형': 2}.get(a)
    if speed is None:                                           # 타격·술사는 예전 체력이 낮을수록 빠르게
        speed = (3 if hp_old <= 132 else 1 if hp_old >= 165 else 2) if a == '술사' else (1 if hp_old >= 231 else 3 if hp_old <= 187 else 2)
    return dict(id=u['id'], name=u['name'], tier=TIER[u['rarity']], tribe=tribe, archetype=a,
                hp=round(30 + hp_old / 8), speed=speed, main=main, second=second, skills=kit, affinity=u['defense'])

UNITS = [build(u) for u in OLD]
json.dump(dict(note='tools/make_new_units.py가 만든 파일. 직접 고치지 말고 그 파일의 규칙을 고친다.', basic=dict(name='쪼기', element='NORMAL', power=6, cost=0), skills=SKILLS),
          open(os.path.join(D, 'new-skills.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump(dict(note='tools/make_new_units.py가 만든 파일. 직접 고치지 말고 그 파일의 규칙을 고친다.', units=UNITS),
          open(os.path.join(D, 'new-units.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

AB = dict(weak='약', resist='반', immune='무', reflect='사', normal='·')
L = ['# 새 규칙용 갈매미 60종 (초안)', '',
     '`tools/make_new_units.py`가 만든 표다. 고치려면 그 파일의 규칙을 고치고 다시 돌린다.', '',
     '상성 칸은 일반·불·물·번개·얼음·자연·성·어둠 순서이고, 약=약점, 반=반감, 무=무효, 사=반사, ·=보통이다.', '',
     '| 번호 | 이름 | 단계 | 종족 | 유형 | 체력 | 속도 | 주력 | 보조 | 기술 1 | 기술 2 | 기술 3 | 상성 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|']
for x in UNITS:
    L.append('| %s | %s | %s | %s | %s | %d | %d | %s | %s | %s | %s |' % (x['id'], x['name'], x['tier'], x['tribe'], x['archetype'], x['hp'], x['speed'], KO[x['main']], KO[x['second']],
             ' | '.join(SKILLS[k]['name'] for k in x['skills']), ''.join(AB[x['affinity'][e]] for e in ELEMS)))
L += ['', '## 기술 36개', '', '| 이름 | 종류 | 원소 | 위력 | 기력 | 내용 |', '|---|---|---|---|---|---|', '| 쪼기 | 기본 공격 | 일반 | 6 | 0 | 모든 갈매미가 쓴다. |']
for k, s in SKILLS.items():
    L.append('| %s | %s | %s | %s | %d | %s |' % (s['name'], s['kindName'], KO[s['element']] if s['element'] else '—', s['power'] or '—', s['cost'], s['desc']))
open(os.path.join(HERE, '..', 'docs', 'new-units.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')

if __name__ == '__main__':
    c = collections.Counter
    print('속도', sorted(c(x['speed'] for x in UNITS).items()), '| 유형', dict(c(x['archetype'] for x in UNITS)))
    print('단계', dict(c(x['tier'] for x in UNITS)), '| 주력 원소', dict(c(KO[x['main']] for x in UNITS)))
    print('기술 종류별 가진 수', dict(c(SKILLS[k]['kindName'] for x in UNITS for k in x['skills'])))
    print('기술 구성이 같은 짝', sum(v - 1 for v in c(tuple(sorted(x['skills'])) for x in UNITS).values()),
          '| 구성+상성까지 같은 짝', sum(v - 1 for v in c((tuple(sorted(x['skills'])), json.dumps(x['affinity'])) for x in UNITS).values()))
    print('쓰이지 않는 기술', [SKILLS[k]['name'] for k in SKILLS if not any(k in x['skills'] for x in UNITS)])
