#!/usr/bin/env python3
"""Une los archivos de src/ (en orden) en app.js, que es lo que se publica.
Uso:  python3 build.py        → genera app.js
      python3 build.py check  → solo comprueba que app.js está al día"""
import glob, sys, os
here = os.path.dirname(os.path.abspath(__file__))
files = sorted(glob.glob(os.path.join(here, 'src', '*.js')))
out = ''.join(open(f, encoding='utf-8').read() for f in files)
target = os.path.join(here, 'app.js')
if len(sys.argv) > 1 and sys.argv[1] == 'check':
    same = os.path.exists(target) and open(target, encoding='utf-8').read() == out
    print('app.js al día' if same else 'app.js NO está al día: ejecuta python3 build.py'); sys.exit(0 if same else 1)
open(target, 'w', encoding='utf-8').write(out)
print(f'app.js generado con {len(files)} archivos ({out.count(chr(10))+1} líneas)')
