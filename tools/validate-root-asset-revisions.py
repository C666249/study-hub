#!/usr/bin/env python3
"""Inspect real prepare outputs for two unchanged releases and one changed script."""
import hashlib,pathlib,re,urllib.parse,json
root=pathlib.Path(__file__).resolve().parents[1]
def read(name):
 h=pathlib.Path('/tmp/prepared-'+name+'.html').read_text()
 revision=re.search(r'<meta name="studyhub-revision" content="([^"]+)"',h).group(1)
 bank=json.loads(re.search(r'<script[^>]+id="studyhub-bank-revisions"[^>]*>(.*?)</script>',h,re.S)[1])
 result={}
 base=urllib.parse.urljoin('https://c666249.github.io/study-hub/',re.search(r'<base[^>]+href="([^"]+)"',h)[1])
 for u in re.findall(r'<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"',h):
  if re.match(r'^(?:https?:|//|data:|#)',u) or not re.search(r'\.(?:js|mjs|css)(?:[?#]|$)',u,re.I):continue
  parsed=urllib.parse.urlsplit(urllib.parse.urljoin(base,u))
  q=urllib.parse.parse_qs(parsed.query)
  p=urllib.parse.unquote(parsed.path).removeprefix('/study-hub/')
  assert len(q['rev'])==1 and re.fullmatch('[a-f0-9]{20}',q['rev'][0]),(p,q)
  assert p not in result
  result[p]=q['rev'][0]
 return revision,bank,result
a,b,c=[read(n) for n in 'abc']
assert a[0]=='1'*40 and b[0]=='2'*40 and c[0]=='3'*40
assert a[1]==b[1]==c[1] and len(a[1])==8
assert len(a[2])==34 and a[2]==b[2]
assert set(a[2])==set(c[2])
assert {p for p in a[2] if a[2][p]!=c[2][p]}=={'src/subject-rail.js'}
for p,rev in c[2].items():assert hashlib.sha256((root/p).read_bytes()).hexdigest()[:20]==rev,(p,rev)
print('PASS actual production --prepare: all 34 static assets identical for UI-only release; changed one script changes exactly its URL; all eight bank revisions unchanged')
