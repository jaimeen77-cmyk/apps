#!/usr/bin/env python3
"""Blind Spot Korean edition (szs_blindspot_ko, 사각지대 카메라 한국어판) from SzymonStach19/szs-blindspot.

    python3 tools/prepare-blindspot.py import   --upstream <checkout> --commit <sha>
    python3 tools/prepare-blindspot.py template --upstream <checkout> --commit <sha> --kit-root <appsKOR checkout>

import   copies apps/szs_blindspot/ (MIT) into this repository with the Korean edition's one change (pages.js: a
         status line is translated before it is measured and cut), and the video program native/szs-sidecam/
         (GPL-3.0-or-later: its source, its build files and the prebuilt package/ the Store installs). It writes
         store/apps/szs_blindspot_ko/ (id and version) and sets the version in mgu-repo.json.
template builds the upstream app in Korean with the upstream kit: localization/szs_blindspot.ko.json as its catalog,
         the Hangul atlas of appsKOR picked by fonts.js for Hangul and sent to the GPU renderer in pieces (as
         tools/prepare-spotify.py does), and tools/spotify-i18n.js as its i18n.js (whole lines and rules only).
         The package, less its SDK and the app's own JavaScript, becomes store/runtime/szs_blindspot.tgz.part-*;
         the car's tools/store-build.js adds the current apps/szs_blindspot/ JavaScript and renames it.
"""
import argparse
import gzip
import hashlib
import importlib.util
import io
import json
import re
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import sys
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parent.parent
APP, STORE_ID, LANGUAGE = 'szs_blindspot', 'szs_blindspot_ko', 'ko'
APP_DIR = ROOT / 'apps' / APP
TOOL_DIR = ROOT / 'native' / 'szs-sidecam'
CATALOG = ROOT / 'localization' / (APP + '.ko.json')
UPSTREAM = 'SzymonStach19/szs-blindspot'
PART = 64 * 1024     # the Korean atlas, five text sizes and the number font: 48 KiB parts would be over 32
KEEP = {'README.ko.md', 'screenshots'}

_spec = importlib.util.spec_from_file_location('prepare_spotify', str(ROOT / 'tools' / 'prepare-spotify.py'))
spotify = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(spotify)

PAGES_PATCHES = [
    ("const { RANGE } = require('./view');\n",
     "const { RANGE } = require('./view');\n"
     "const { t: tr } = require('./kit/i18n');   // jaimeen77-cmyk/apps (한국어판)\n", 1),
    ("function fit(cv, s, w, size, font) {\n    let t = String(s);\n",
     "function fit(cv, s, w, size, font) {\n"
     "    // jaimeen77-cmyk/apps (한국어판): translated before it is measured and cut, so a cut line is a cut translation\n"
     "    let t = tr(String(s));\n", 1),
]

NOTICE = """Blind Spot {version} - Korean edition (사각지대 카메라 한국어판, szs_blindspot_ko)

Source: SzymonStach19/szs-blindspot, apps/szs_blindspot (commit {commit}), MIT License (LICENSE).
Changed by jaimeen77-cmyk/apps: Korean text (localization/szs_blindspot.ko.json, tools/spotify-i18n.js),
pages.js status lines translated before they are measured and cut, and Store packaging.
Corresponding source: https://github.com/jaimeen77-cmyk/apps

The video program (szs-sidecam, native/szs-sidecam) is a program of its own, GPL-3.0-or-later: its source is in
native/szs-sidecam/src of the repository; see native/szs-sidecam/NOTICE. The app only talks to it over a socket.
Runtime kit: cauliflowermossgrape/idrive7-apps kit, MIT. Korean font: Noto Sans CJK KR, SIL Open Font License 1.1
(OFL-NotoSansKR.txt), the atlas of jaimeen77-cmyk/appsKOR.

Where the app's facts about the car come from (the original NOTICE):

"""


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')


def replace(text, old, new, count, what):
    if text.count(old) != count:
        raise SystemExit('%s: expected %d of %r, found %d (upstream changed: update tools/prepare-blindspot.py)'
                         % (what, count, old[:70], text.count(old)))
    return text.replace(old, new)


def cmd_import(a):
    src = a.upstream / 'apps' / APP
    spec = json.loads((src / 'app.json').read_text(encoding='utf-8'))
    if spec['id'] != APP:
        raise SystemExit('not the Blind Spot app: ' + str(src))
    APP_DIR.mkdir(parents=True, exist_ok=True)
    for f in APP_DIR.iterdir():
        if f.name not in KEEP:
            shutil.rmtree(f) if f.is_dir() else f.unlink()
    for f in sorted(src.iterdir()):
        if f.is_file() and not f.name.startswith('.') and f.name != 'NOTICE':
            shutil.copy2(f, APP_DIR / f.name)
    pages = APP_DIR / 'pages.js'
    code = pages.read_text(encoding='utf-8')
    for old, new, count in PAGES_PATCHES:
        code = replace(code, old, new, count, 'pages.js')
    pages.write_text(code, encoding='utf-8', newline='\n')
    spec['storeMguHmi'] = spec.get('mguHmi', ['ID7'])
    write_json(APP_DIR / 'app.json', spec)
    (APP_DIR / 'NOTICE').write_text(NOTICE.format(version=spec['version'], commit=a.commit) +
                                    (src / 'NOTICE').read_text(encoding='utf-8'), encoding='utf-8', newline='\n')
    shutil.copyfile(a.upstream / 'LICENSE', APP_DIR / 'LICENSE')
    # the video program: its source (GPL) and the package the Store installs, as upstream has them
    if TOOL_DIR.exists():
        shutil.rmtree(TOOL_DIR)
    shutil.copytree(a.upstream / 'native' / 'szs-sidecam', TOOL_DIR,
                    ignore=shutil.ignore_patterns('build', '.*', '__pycache__'))
    (TOOL_DIR / 'UPSTREAM').write_text('%s native/szs-sidecam, commit %s (GPL-3.0-or-later), unchanged.\n'
                                       % (UPSTREAM, a.commit), encoding='utf-8', newline='\n')
    listing = ROOT / 'store/apps' / STORE_ID
    write_json(listing / 'app.json', {'id': STORE_ID, 'version': spec['version']})
    shutil.copy2(APP_DIR / 'icon.png', listing / 'icon.png')
    repo_file = ROOT / 'mgu-repo.json'
    text = repo_file.read_text(encoding='utf-8')
    found = re.search(r'(\{"id": "%s", "version": ")([0-9.]+)(")' % STORE_ID, text)
    if found:
        repo_file.write_text(text[:found.start(2)] + spec['version'] + text[found.end(2):], encoding='utf-8', newline='\n')
    tool = json.loads((TOOL_DIR / 'package' / 'component.json').read_text(encoding='utf-8'))
    print('apps/%s: Blind Spot %s, native/szs-sidecam %s from %s@%s%s' % (
        APP, spec['version'], tool['version'], UPSTREAM, a.commit[:12],
        '' if found else ' (add the %s and szs-sidecam entries to mgu-repo.json)' % STORE_ID))


def fingerprint():
    code = ("const fs=require('fs'),b=require(process.argv[1]);"
            "process.stdout.write(b.fingerprint(JSON.parse(fs.readFileSync(process.argv[2],'utf8')),process.argv[3]));")
    return subprocess.check_output(['node', '-e', code, str(ROOT / 'tools/store-build.js'), str(APP_DIR / 'app.json'), APP],
                                   text=True).strip()


def cmd_template(a):
    catalog = json.loads(CATALOG.read_text(encoding='utf-8'))
    spec = json.loads((APP_DIR / 'app.json').read_text(encoding='utf-8'))
    with tempfile.TemporaryDirectory(prefix='blindspot-ko-') as tmp:
        work = Path(tmp) / 'upstream'
        shutil.copytree(a.upstream, work, ignore=shutil.ignore_patterns('.git', 'dist', 'oap-sdk', 'node_modules', 'native'))
        # the app exactly as this repository has it (the template's UI is built from this app.json)
        shutil.rmtree(work / 'apps' / APP)
        shutil.copytree(APP_DIR, work / 'apps' / APP, ignore=lambda d, names: [n for n in names if n in KEEP])
        kit = work / 'kit/runtime'
        write_json(kit / 'locales' / (LANGUAGE + '.json'), catalog['strings'])
        for name in ('korean.json', 'OFL-NotoSansKR.txt'):
            shutil.copyfile(a.kit_root / 'kit/localization/fonts' / name, kit / 'fonts' / name)
        # the Chinese atlas never beside the Korean one: the renderer's shared glyph texture keeps its room
        (kit / 'fonts' / 'cjk.json').unlink()
        (kit / 'fonts' / 'OFL-NotoSansSC.txt').unlink()
        fonts = (kit / 'fonts.js').read_text(encoding='utf-8')
        fonts = replace(fonts, "    if (text && /[\\u3000-\\u9fff\\uff00-\\uffef]/.test(text)) name = 'cjk';\n",
                        "    // jaimeen77-cmyk/apps (한국어판): Hangul from the Korean atlas (fonts/korean.json, as appsKOR)\n"
                        "    if (text && /[\\u1100-\\u11ff\\u3130-\\u318f\\ua960-\\ua97f\\uac00-\\ud7ff]/.test(text) && family('korean')) name = 'korean';\n"
                        "    else if (text && /[\\u3000-\\u9fff\\uff00-\\uffef]/.test(text)) name = 'cjk';\n", 1, 'fonts.js')
        fonts = replace(fonts, 'function measure(f, s) {', spotify.FONTS_PIECES + 'function measure(f, s) {', 1, 'fonts.js')
        fonts = replace(fonts, 'module.exports = { get, measure };', 'module.exports = { get, measure, piece, PIECE_H };', 1, 'fonts.js')
        (kit / 'fonts.js').write_text(fonts, encoding='utf-8', newline='\n')
        record = replace((kit / 'record.js').read_text(encoding='utf-8'), spotify.RECORD_OLD, spotify.RECORD_NEW, 1, 'record.js')
        (kit / 'record.js').write_text(record, encoding='utf-8', newline='\n')
        shutil.copyfile(ROOT / 'tools/spotify-i18n.js', kit / 'i18n.js')
        (work / 'kit/tools/locale-revisions.json').write_text(json.dumps(dict(
            json.loads((work / 'kit/tools/locale-revisions.json').read_text()), ko=1)))
        # build.py copies an oap-sdk module into the package; a stand-in, left out of the template below
        (work / 'oap-sdk').mkdir()
        (work / 'oap-sdk/index.js').write_text('module.exports = {};\n')
        (work / 'oap-sdk/package.json').write_text('{"name": "oap-sdk", "version": "0.0.0"}\n')
        subprocess.check_call([sys.executable, '-c', 'import sys; sys.path.insert(0, "kit/tools"); import build; '
                               'build.build(%r, %r)' % (APP, LANGUAGE)], cwd=work)
        built = sorted((work / 'dist').glob('%s@%s-*.tgz' % (APP, spec['version'])))
        if len(built) != 1:
            raise SystemExit('expected one Korean package in dist/, found %s' % [p.name for p in built])
        own = {p.name for p in APP_DIR.glob('*.js')} | {'app.js', 'LICENSE', 'NOTICE'}
        own.discard('main.js')
        stage = Path(tmp) / 'package'
        with tarfile.open(built[0]) as source:
            for member in source:
                parts = PurePosixPath(member.name).parts
                if not parts or parts[0] != 'package' or '..' in parts or member.issym() or member.islnk():
                    raise SystemExit('unexpected archive member: ' + member.name)
                if 'node_modules' in parts:
                    continue    # never the SDK (here a stand-in): the Store adds the head unit's own
                if len(parts) == 3 and parts[1] == 'javascript' and parts[2] in own:
                    continue    # the app's JavaScript comes from apps/szs_blindspot/ on the head unit
                target = stage.joinpath(*parts[1:])
                if member.isdir():
                    target.mkdir(parents=True, exist_ok=True)
                elif member.isfile():
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(source.extractfile(member).read())
        shutil.copyfile(work / 'kit/LICENSE', stage / 'LICENSE.MIT')
        locale_file = stage / 'javascript/kit/locale.json'
        locale = json.loads(locale_file.read_text(encoding='utf-8'))
        if locale.get('language') != LANGUAGE:
            raise SystemExit('the build is not Korean: ' + str(locale.get('language')))
        locale['rules'] = catalog['rules']
        locale_file.write_text(json.dumps(locale, ensure_ascii=False), encoding='utf-8', newline='\n')
        pkg_file = stage / 'package.json'
        pkg = json.loads(pkg_file.read_text(encoding='utf-8'))
        pkg['version'] = spec['version']     # store-build.js sets {version}; the template carries the plain one
        pkg['displayName'] = catalog['strings'].get(spec['title'], spec['title'])
        pkg['description'] = ('깜빡이를 켜고 D단으로 달리면 그쪽 측면 카메라 영상을 계기판 지도 자리에 보여 줌 · '
                              '360 카메라(위에서 보기) 필요 · 보조 기능일 뿐, 거울과 어깨 너머를 꼭 보세요')
        write_json(pkg_file, pkg)
        for f in stage.rglob('*.json'):
            text = f.read_text(encoding='utf-8')
            if spec['version'] + '-' in text:
                f.write_text(text.replace(spec['version'] + '-' + LANGUAGE + '.1', spec['version']), encoding='utf-8', newline='\n')
        runtime = ROOT / 'store/runtime'
        archive = Path(tmp) / 'runtime.tgz'
        with archive.open('wb') as out, gzip.GzipFile(fileobj=out, filename='', mode='wb', mtime=0) as zipped, \
                tarfile.open(fileobj=zipped, mode='w') as tar:
            for f in sorted(stage.rglob('*')):
                if f.is_file():
                    info = tarfile.TarInfo('package/' + f.relative_to(stage).as_posix())
                    data = f.read_bytes()
                    info.size, info.mode = len(data), 0o644
                    tar.addfile(info, io.BytesIO(data))
        data = archive.read_bytes()
        with tarfile.open(archive) as check:
            names = check.getnames()
        if any('node_modules' in n or '/oap-sdk/' in n for n in names):
            raise SystemExit('SDK in the template')
        for old in runtime.glob(APP + '.tgz.part-*'):
            old.unlink()
        parts = []
        for index, at in enumerate(range(0, len(data), PART)):
            name = '%s.tgz.part-%02d' % (APP, index)
            (runtime / name).write_bytes(data[at:at + PART])
            parts.append(name)
        if len(parts) > 32:
            raise SystemExit('template exceeds 32 parts')
        write_json(runtime / (APP + '.json'), {
            'schema': 1, 'id': APP, 'language': LANGUAGE, 'source_version': spec['version'],
            'ui_sha256': fingerprint(), 'size': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'parts': parts,
            'provenance': {'app': UPSTREAM, 'app_commit': a.commit, 'app_license': 'MIT',
                           'runtime': UPSTREAM + ' kit', 'license': 'MIT', 'korean_font': 'jaimeen77-cmyk/appsKOR',
                           'korean_font_commit': a.kit_commit, 'sdk_included': False}})
        print('%s: %d bytes, %d SDK-free parts; version %s' % (APP, len(data), len(parts), spec['version']))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest='cmd', required=True)
    for name in ('import', 'template'):
        c = sub.add_parser(name)
        c.add_argument('--upstream', type=Path, required=True)
        c.add_argument('--commit', required=True)
        if name == 'template':
            c.add_argument('--kit-root', type=Path, required=True)
            c.add_argument('--kit-commit', default='')
    a = p.parse_args()
    if a.cmd == 'template' and not a.kit_commit:
        a.kit_commit = subprocess.check_output(['git', '-C', str(a.kit_root), 'rev-parse', 'HEAD'], text=True).strip()
    (cmd_import if a.cmd == 'import' else cmd_template)(a)
