"""Prüft einen Pull Request: Ändert er einen sicherheitskritischen Pfad (.github/sicherheitskritisch.txt),
oder fügt er Ausnahme-Kommentare für Scanner ein (nosemgrep, gitleaks:allow …),
muss er auch docs/sicherheit.md ändern – dort steht die Nachprüfung mit unabhängigem Prüfer.

Aufruf: python3 .github/scripts/sicherheitskritisch.py <Basis-Commit> [<Kopf-Commit>]
"""

import os
import re
import subprocess
import sys

# in der CI aus dem Basis-Commit (siehe ci.yml), damit ein Pull Request die Liste nicht für sich selbst ändert
LISTE = os.environ.get('SICHERHEITSKRITISCH_LISTE', '.github/sicherheitskritisch.txt')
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


# Ausnahmen mitten im Code: ein solcher Kommentar schaltet einen Scanner für eine Stelle ab (Opengrep, Secret-Scan,
# Trivy, CodeQL) oder die Typprüfung. Die Pfadliste erfasst das nicht – deshalb werden neue Zeilen im Diff durchsucht.
AUSNAHME = re.compile(
    r'nosem(?:grep)?\b|\bnosec\b|(?:gitleaks|betterleaks):allow|trivy:ignore|\blgtm\[|\bcodeql\[|@ts-(?:ignore|nocheck|expect-error)',
    re.I,
)
# Geheimnis-Marker wirken auch in Doku (der Secret-Scan liest sie) – sie werden überall gemeldet
GEHEIM = re.compile(r'(?:gitleaks|betterleaks):allow', re.I)
# Doku und dieses Skript nennen die übrigen Kommentare nur
NUR_DOKU = re.compile(r'^(docs/[^/].*\.md|[^/]+\.md|\.github/scripts/sicherheitskritisch\.py)$')


def git(*args: str) -> bytes:
    return subprocess.run(['git', '-c', 'core.quotePath=false', *args], check=True, capture_output=True).stdout


def neue_ausnahmen(basis: str, kopf: str) -> list[str]:
    """Hinzugefügte Zeilen je Datei – ohne die Kopfzeilen des Diffs zu deuten (Dateinamen mit Umlauten, Anführungszeichen,
    vorgetäuschte „+++“-Zeilen) und als Text auch dort, wo .gitattributes eine Datei als binär markiert."""
    namen = [n.decode('utf-8', 'surrogateescape') for n in git('diff', '-z', '--name-only', '--no-renames', '--diff-filter=d', f'{basis}...{kopf}').split(b'\0') if n]
    funde = []
    for datei in namen:
        aus = git('diff', '-U0', '--text', '--no-ext-diff', '--no-textconv', '--no-color', '--no-renames', f'{basis}...{kopf}', '--', datei)
        im_abschnitt = False
        for z in aus.decode('utf-8', 'replace').splitlines():
            if z.startswith('@@'):
                im_abschnitt = True
            elif im_abschnitt and z.startswith('+'):
                treffer = AUSNAHME.search(z)
                if treffer and (not NUR_DOKU.match(datei) or GEHEIM.search(z)):
                    funde.append(f'{datei}: {treffer.group(0)}')
    return funde


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    basis, kopf = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'HEAD'
    muster = muster_lesen()
    dateien = geaenderte_dateien(basis, kopf)
    kritisch = [(d, m) for d in dateien for (m, rx) in muster if rx.match(d)]
    ausnahmen = neue_ausnahmen(basis, kopf)
    if not kritisch and not ausnahmen:
        print('Keine sicherheitskritischen Pfade geändert, keine neuen Ausnahme-Kommentare.')
        return 0
    if kritisch:
        print('Sicherheitskritische Pfade geändert:')
        for d, m in kritisch:
            print(f'  {d}  (Muster {m})')
    if ausnahmen:
        print('Neue Ausnahme-Kommentare (schalten einen Scanner oder die Typprüfung an einer Stelle ab):')
        for a in ausnahmen:
            print(f'  {a}')
    if NACHWEIS in dateien:
        print(f'{NACHWEIS} ist im selben Pull Request ergänzt – in Ordnung. Bitte den Diff der kritischen Dateien und die Nachprüfung lesen.')
        return 0
    print(f'::error::Sicherheitskritische Pfade oder Ausnahme-Kommentare geändert, aber {NACHWEIS} nicht ergänzt. '
          'Vor dem Merge: Nachprüfung mit unabhängigem Prüfer (Skill sicherheitspruefung-asvs), Abschnitt in docs/sicherheit.md.')
    return 1


if __name__ == '__main__':
    sys.exit(main())
