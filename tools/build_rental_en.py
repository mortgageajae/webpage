"""렌탈 투자 타당성 계산기 영어판 JS 생성.

assets/js/rental-feasibility/app.js, rules.js 의 한국어 문자열 리터럴을
tools/data/rental-feasibility-en.json 사전으로 바꿔 app-en.js, rules-en.js 를 만든다.
계산 로직은 한국어판 하나만 고치고, 영어판은 이 스크립트로 다시 만든다 (build.py 가 자동 실행).
사전에 없는 한국어 문자열이 있으면 경고하고 그 문자열은 한국어로 남긴다.

사용: python3 -I tools/build_rental_en.py   (저장소 루트에서)
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, 'assets', 'js', 'rental-feasibility')
DICT = os.path.join(ROOT, 'tools', 'data', 'rental-feasibility-en.json')
HAN = re.compile(r'[\uac00-\ud7a3]')


def literals(src):
    """JS 소스의 문자열 리터럴 위치 [(시작, 끝)] (따옴표 포함). 주석·정규식 리터럴은 건너뜀."""
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if src.startswith('//', i):
            j = src.find('\n', i)
            i = n if j < 0 else j
            continue
        if src.startswith('/*', i):
            i = src.find('*/', i) + 2
            continue
        if c == '/':
            k = i - 1
            while k >= 0 and src[k] in ' \t\n':
                k -= 1
            if k < 0 or src[k] in '(,=:[!&|?{};+':
                j, cls = i + 1, False
                while True:
                    ch = src[j]
                    if ch == '\\':
                        j += 2
                        continue
                    if ch == '[':
                        cls = True
                    elif ch == ']':
                        cls = False
                    elif ch == '/' and not cls:
                        break
                    j += 1
                i = j + 1
                continue
        if c in '\'"`':
            j = i + 1
            while src[j] != c:
                if src[j] == '\\':
                    j += 1
                j += 1
            out.append((i, j + 1))
            i = j + 1
            continue
        i += 1
    return out


def translate(src, d, missing):
    parts, last = [], 0
    for a, b in literals(src):
        q, inner = src[a], src[a + 1:b - 1]
        new = None
        if HAN.search(inner):
            new = d['literals'].get(inner)
            if new is None:
                missing.append(inner)
        elif inner in d.get('other', {}):
            new = d['other'][inner]
        if new is not None:
            new = re.sub(r'(?<!\\)' + re.escape(q), '\\' + q, new)
            parts.append(src[last:a] + q + new + q)
            last = b
    parts.append(src[last:])
    return ''.join(parts)


def main():
    d = json.load(open(DICT, encoding='utf-8'))
    missing = []
    for name in ('app', 'rules'):
        src = open(os.path.join(DIR, name + '.js'), encoding='utf-8').read()
        out = translate(src, d, missing)
        head = '/* 자동 생성: tools/build_rental_en.py 가 %s.js 를 영어로 바꾼 파일. 직접 고치지 말 것. */\n' % name
        with open(os.path.join(DIR, name + '-en.js'), 'w', encoding='utf-8') as f:
            f.write(head + out)
    if missing:
        print('경고: 렌탈 계산기 영어 사전에 없는 한국어 문자열 %d개 (영어판에 한국어로 남음):' % len(missing))
        for m in missing:
            print('  ', m)
    else:
        print('rental-feasibility 영어판 JS 생성 완료')


if __name__ == '__main__':
    main()
