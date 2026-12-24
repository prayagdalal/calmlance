"""Packs the web app into one HTML file that can be shared as a page. Run: python3 scripts/preview.py out.html"""
import base64, json, os, re, shutil, subprocess, sys, pathlib
out = sys.argv[1]; tmp = pathlib.Path('.preview')
keep = open('app.json').read(); cfg = json.loads(keep)
cfg['expo']['plugins'] = [['expo-router', {'asyncRoutes': False}] if p == 'expo-router' else p for p in cfg['expo']['plugins']]
try:
    open('app.json', 'w').write(json.dumps(cfg, indent=2))
    subprocess.run(['npx', 'expo', 'export', '--platform', 'web', '--output-dir', str(tmp), '--clear'], check=True, env={**os.environ, 'EXPO_PUBLIC_PREVIEW': '1', 'EXPO_OFFLINE': '1', 'CI': '1', 'EXPO_NO_TELEMETRY': '1'}, stdout=subprocess.DEVNULL)
finally:
    open('app.json', 'w').write(keep)
html = (tmp / 'index.html').read_text()
srcs = re.findall(r'<script[^>]*src="([^"]+)"[^>]*></script>', html)
js = '\n;\n'.join((tmp / s.lstrip('/')).read_text() for s in srcs)
used = 0
for f in tmp.rglob('*'):
    if f.suffix in ('.ttf', '.png') and f.is_file():
        url = '/' + f.relative_to(tmp).as_posix(); mime = 'font/ttf' if f.suffix == '.ttf' else 'image/png'
        if url in js: js = js.replace(url, f'data:{mime};base64,' + base64.b64encode(f.read_bytes()).decode()); used += 1
js = js.replace('</script', '<\\/script')
styles = ''.join(re.findall(r'<style.*?</style>', html, re.S))
page = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Calmlance preview</title>
<meta name="claude:search" content="Calmlance, a working preview of an app for freelancers. Paste a client's message to get a proposal with three prices, follow projects, check for unpaid extra work, send invoices and see real income after fees. Money and progress are shown as rising water in deep teal. Uses made-up sample clients.">
<meta name="viewport" content="width=device-width, initial-scale=1">
{styles}<style>html,body{{background:#0D5265}}#root{{height:100dvh}}</style></head>
<body><div id="root"></div>
<script>try{{history.replaceState(null,'','/')}}catch(e){{}}</script>
<script>{js}</script></body></html>'''
pathlib.Path(out).write_text(page); shutil.rmtree(tmp); print('scripts', len(srcs), 'assets inlined', used, 'MB', round(len(page) / 1e6, 2), 'left', re.findall(r'"/assets/[^"]{0,60}', page)[:3])
