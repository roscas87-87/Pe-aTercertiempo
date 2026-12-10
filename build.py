#!/usr/bin/env python3
"""Une los archivos de src/ (en orden) y genera app.js, que es lo que se publica.
Si está instalado esbuild, además lo comprime (y deja app.js.map para poder leer los errores).

Uso:  python3 build.py        → genera app.js
      python3 build.py check  → comprueba que app.js está al día
Para comprimir: npm i -g esbuild   (o deja esbuild en ../tools/node_modules/.bin)"""
import glob, sys, os, shutil, subprocess, tempfile
here = os.path.dirname(os.path.abspath(__file__))
files = sorted(glob.glob(os.path.join(here, 'src', '*.js')))
src = ''.join(open(f, encoding='utf-8').read() for f in files)

def find_esbuild():
    for c in [os.environ.get('ESBUILD'), shutil.which('esbuild'), os.path.join(here, '..', 'tools', 'node_modules', '.bin', 'esbuild')]:
        if c and os.path.exists(c): return c

def build():
    eb = find_esbuild()
    if not eb: return src, None
    with tempfile.TemporaryDirectory() as d:
        inp = os.path.join(d, 'app.src.js'); outp = os.path.join(d, 'app.js')
        open(inp, 'w', encoding='utf-8').write(src)
        subprocess.run([eb, inp, '--minify', '--format=esm', '--target=es2020', '--charset=utf8', '--legal-comments=none',
                        '--sourcemap=external', '--sources-content=true', '--log-level=warning', f'--outfile={outp}'], check=True)
        js = open(outp, encoding='utf-8').read().rstrip() + '\n//# sourceMappingURL=app.js.map\n'
        mp = open(outp + '.map', encoding='utf-8').read().replace('"sources":["app.src.js"]', '"sources":["app.src.js"]')
        return js, mp

js, mp = build()
target = os.path.join(here, 'app.js')
if len(sys.argv) > 1 and sys.argv[1] == 'check':
    same = os.path.exists(target) and open(target, encoding='utf-8').read() == js
    print('app.js al día' if same else 'app.js NO está al día: ejecuta python3 build.py'); sys.exit(0 if same else 1)
open(target, 'w', encoding='utf-8').write(js)
if mp: open(target + '.map', 'w', encoding='utf-8').write(mp)
elif os.path.exists(target + '.map'): os.remove(target + '.map')
print(f"app.js generado con {len(files)} archivos: {len(js)//1024} KB{' (comprimido)' if mp else ''}")
