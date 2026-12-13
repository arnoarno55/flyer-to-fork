"""Publish this static site from main using a one-time, payload-bound GitHub OIDC token."""
import base64
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import build_opener, HTTPRedirectHandler, Request

REPO = 'arnoarno55/flyer-to-fork'
BASE = 'https://arnaudjoakim.com/'
TARGET = BASE + 'flyer-to-fork/'
RECEIVER = BASE + 'aj-publish.php'
ROOT = Path(__file__).resolve().parent / '.'
FILES = ('meals.webp', 'style.css', 'recipes.js', 'app.js', 'offers.json', 'index.html')


class Direct(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def get(url, token=None, body=None):
    headers = {'Cache-Control': 'no-cache', 'User-Agent': 'portfolio-publish/1'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    if body:
        headers['Content-Type'] = 'application/octet-stream'
    request = Request(url, data=body, headers=headers)
    with build_opener(Direct).open(request, timeout=25) as response:
        return response.read(4_000_000)


def pack():
    release = {}
    for name in FILES:
        p = ROOT / name
        if p.is_symlink() or not p.is_file() or p.stat().st_size > 1_500_000:
            sys.exit('Invalid static file ' + name)
        data = p.read_bytes()
        if name=='meals.webp':
            if data[:4]!=b'RIFF' or data[8:12]!=b'WEBP':
                sys.exit('Invalid food photography')
            release[name]=data
            continue
        text = data.decode('utf-8')
        if not text.strip() or re.search(r'<\?|chatgpt\.com/space/|drive\.google\.com/|-----BEGIN .*PRIVATE KEY-----', text, re.I):
            sys.exit('Check content of ' + name)
        release[name] = data
    html = release['index.html'].decode()
    if not all(x in html.lower() for x in ('<!doctype html>', '<title>', 'viewport', '</html>')):
        sys.exit('Incomplete HTML')
    for name, data in release.items():
        if name not in ('index.html','offers.json') and name not in html:
            sys.exit('Missing reference to ' + name)
        if name.endswith('.js'):
            subprocess.run(['node', '--check'], input=data, check=True)
    for script in re.findall(r'<script(?:\s[^>]*)?>(.*?)</script>', html, re.I | re.S):
        if script.strip() and not script.strip().startswith('{'):
            subprocess.run(['node', '--check'], input=script.encode(), check=True)
    print('Validated:', ', '.join(release))
    return release


def publish(release):
    env = os.environ
    if env['GITHUB_REPOSITORY'] != REPO or env['GITHUB_REF'] != 'refs/heads/main':
        sys.exit('Not the production branch')
    sha = env['GITHUB_SHA']
    head = json.loads(get('https://api.github.com/repos/' + REPO + '/commits/main', env['GH_TOKEN']))
    if head['sha'] != sha:
        sys.exit('Superseded commit. Run this workflow on the latest main instead.')
    files = {k: base64.b64encode(v).decode('ascii') for k, v in release.items()}
    body = base64.b64encode(gzip.compress(json.dumps(files).encode(), mtime=0))
    if len(body) > 2_500_000:
        sys.exit('Release too large')
    audience = RECEIVER + '/' + hashlib.sha256(body).hexdigest()
    url = env['ACTIONS_ID_TOKEN_REQUEST_URL'] + '&audience=' + quote(audience, safe='')
    jwt = json.loads(get(url, env['ACTIONS_ID_TOKEN_REQUEST_TOKEN']))['value']
    print('::add-mask::' + jwt, flush=True)
    try:
        receipt = json.loads(get(RECEIVER, body=jwt.encode('ascii') + b'\n' + body))
    except HTTPError as e:
        reason = e.read(96)
        if re.fullmatch(rb'aj: [a-z -]+', reason):
            print(reason.decode())
        sys.exit('InMotion returned HTTP ' + str(e.code))
    if receipt.get('deployed') != sha:
        sys.exit('Missing deployment confirmation')
    print('InMotion accepted', sha, 'and updated', receipt['updated'], 'file(s)')
    for name, expected in release.items():
        url = TARGET + ('' if name == 'index.html' else name)
        for attempt in range(5):
            try:
                if get(url + '?release=' + sha + '-' + str(attempt)) == expected:
                    print('Verified', url, hashlib.sha256(expected).hexdigest())
                    break
            except (URLError, TimeoutError):
                pass
            time.sleep(3 * (attempt + 1))
        else:
            sys.exit('Live verification failed for ' + url)
    with open(env['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as out:
        print('Verified [' + TARGET + '](' + TARGET + ') against ' + sha + ' for all ' + str(len(release)) + ' files.', file=out)


if __name__ == '__main__':
    if sys.argv[1:] == ['check']:
        sys.path.insert(0,str(ROOT))
        from preview import check
        check(pack(), get, BASE)
    elif sys.argv[1:] == ['publish']:
        publish(pack())
    else:
        sys.exit('Usage: python3 -I deploy.py check | publish')
