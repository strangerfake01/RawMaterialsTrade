#!/usr/bin/env python3
"""Read-only hero preload/picture parity and video-deferred-load check."""
from pathlib import Path
import re
r=Path(__file__).resolve().parents[1]
srcset='/assets/images/hero/hero-800.webp 800w, /assets/images/hero/hero-1200.webp 1200w, /assets/images/hero/hero-1600.webp 1600w'
for f in ('index.html','hu.html','de-at.html'):
 s=(r/f).read_text()
 assert f'imagesrcset="{srcset}"' in s and f'srcset="{srcset}"' in s, f
 assert 'imagesizes="100vw"' in s
 video=re.search(r'<video\b[^>]*class="hero-hover-video"[^>]*>',s).group()
 assert 'preload="none"' in video and 'poster=' not in video,f
 assert 'fetchpriority="high" height="900" loading="eager"' in s,f
 assert '20+' not in s,f
 sizes=[(r/f'assets/images/hero/hero-{w}.webp').stat().st_size for w in (800,1200,1600)]
 assert sizes[0]<sizes[1]<sizes[2]
assert "video.poster=image.currentSrc" in (r/'assets/js/site.v20261108.js').read_text()
print("Three locales: responsive hero preload/source parity, deferred video, file size ordering and unambiguous company-age wording pass.",sizes)
