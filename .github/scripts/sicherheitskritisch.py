"""Prüft einen Pull Request: Ändert er einen sicherheitskritischen Pfad (.github/sicherheitskritisch.txt),
muss er auch docs/sicherheit.md ändern – dort steht die Nachprüfung mit unabhängigem Prüfer.

Aufruf: python3 .github/scripts/sicherheitskritisch.py <Basis-Commit> [<Kopf-Commit>]
"""

import re
import subprocess
import sys

LISTE = '.github/sicherheitskritisch.txt'
NACHWEIS = 'docs/sicherheit.md'


def als_regex(muster: str) -> re.Pattern[str]:
    """Glob-Muster wie in .gitignore: ** = beliebig viele Ordner, * = beliebige Zeichen ohne /, ? = ein Zeichen."""
    teile = []
    i = 0
    while i < len(muster):
        if muster.startswith('**/', i):
            teile.append('(?:.*/)?')
            i += 3
        elif muster.startswith('**', i):
            teile.append('.*')
            i += 2
        elif muster[i] == '*':
            teile.append('[^/]*')
            i += 1
        elif muster[i] == '?':
            teile.append('[^/]')
            i += 1
        else:
            teile.append(re.escape(muster[i]))
            i += 1
    return re.compile('^' + ''.join(teile) + '$')


def muster_lesen() -> list[tuple[str, re.Pattern[str]]]:
    with open(LISTE, encoding='utf-8') as f:
        zeilen = [z.strip() for z in f]
    return [(z, als_regex(z)) for z in zeilen if z and not z.startswith('#')]


def geaenderte_dateien(basis: str, kopf: str) -> list[str]:
    aus = subprocess.run(['git', 'diff', '--name-only', f'{basis}...{kopf}'], check=True, capture_output=True, text=True)
    return [z for z in aus.stdout.splitlines() if z]


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    basis, kopf = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'HEAD'
    muster = muster_lesen()
    dateien = geaenderte_dateien(basis, kopf)
    kritisch = [(d, m) for d in dateien for (m, rx) in muster if rx.match(d)]
    if not kritisch:
        print('Keine sicherheitskritischen Pfade geändert.')
        return 0
    print('Sicherheitskritische Pfade geändert:')
    for d, m in kritisch:
        print(f'  {d}  (Muster {m})')
    if NACHWEIS in dateien:
        print(f'{NACHWEIS} ist im selben Pull Request ergänzt – in Ordnung. Bitte den Diff der kritischen Dateien und die Nachprüfung lesen.')
        return 0
    print(f'::error::Sicherheitskritische Pfade geändert, aber {NACHWEIS} nicht ergänzt. '
          'Vor dem Merge: Nachprüfung mit unabhängigem Prüfer (Skill sicherheitspruefung-asvs), Abschnitt in docs/sicherheit.md.')
    return 1


if __name__ == '__main__':
    sys.exit(main())
