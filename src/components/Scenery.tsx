import { useEffect, useState } from 'react';
import { scenery, type Appearance } from '../lib/appearance';

export function Scenery({ preferences, hour }: { preferences: Appearance; hour: number }) {
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  return (
    <div className="scenery" data-scene={scenery(preferences.scene, hour)}
      data-paused={preferences.paused || hidden} aria-hidden="true">
      <div className="sun" />
      <svg className="landscape" viewBox="0 0 400 860" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="sea" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#2d8490"/>
            <stop offset="1" stopColor="#0a3046"/>
          </linearGradient>
          <linearGradient id="hill" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#688c92"/>
            <stop offset="1" stopColor="#244f63"/>
          </linearGradient>
          <radialGradient id="halo">
            <stop stopColor="#fce5b5" stopOpacity=".55"/>
            <stop offset="1" stopColor="#fce5b5" stopOpacity="0"/>
          </radialGradient>
        </defs>
        <circle className="dusk" cx="304" cy="405" r="116" fill="url(#halo)"/>
        <g className="cloud" fill="#d7e3ee" opacity=".42">
          <path d="M-20 126 Q8 114 25 122 Q49 79 77 121 Q103 94 128 128 Q153 124 169 137 L-20 137Z"/>
          <path d="M223 215 Q250 195 264 210 Q287 172 318 206 Q342 199 369 222 H223Z" opacity=".6"/>
        </g>
        <g className="cloud cloud2" fill="#f3dfdf" opacity=".44">
          <path d="M235 310 Q255 287 284 300 Q307 270 333 302 Q357 291 397 320 H235Z"/>
          <path d="M-15 252 Q12 232 40 249 Q70 218 105 258 H-15Z"/>
        </g>
        <path d="M0 540 Q56 467 103 484 Q145 502 178 536 Q216 473 257 490 Q314 513 358 463 Q379 440 400 460 V625 H0Z" fill="#789198" opacity=".7"/>
        <path d="M0 590 Q62 524 115 540 Q151 568 194 552 Q253 536 295 569 Q346 516 400 531 V640 H0Z" fill="url(#hill)"/>
        <path d="M0 602 Q120 583 240 601 T400 598 V860 H0Z" fill="url(#sea)"/>
        <g className="wave" fill="#a9d3ce" opacity=".24">
          <path d="M-60 620 Q0 609 60 620 T180 620 T300 620 T420 620 T540 620 V627 Q480 618 420 627 T300 627 T180 627 T60 627 T-60 627Z"/>
          <path d="M-50 697 Q10 683 75 697 T210 697 T350 697 T490 697 V706 Q425 696 350 706 T210 706 T75 706 T-50 706Z"/>
        </g>
        <g className="wave wave2" fill="#83b8c2" opacity=".25">
          <path d="M-60 750 Q30 730 120 750 T300 750 T480 750 V760 Q390 740 300 760 T120 760 T-60 760Z"/>
          <path d="M-60 810 Q30 792 120 810 T300 810 T480 810 V819 Q390 805 300 819 T120 819 T-60 819Z"/>
        </g>
      </svg>
      <svg className="sail" viewBox="-20 -50 90 65">
        <g className="boat">
          <path d="M0 0 L43 0 L32 7 L7 7Z" fill="#e4c5a6"/>
          <path d="M21 -39 V-2" stroke="#eff5ed" strokeWidth="1.5"/>
          <path d="M22 -38 L22 -4 L40 -4Z" fill="#e8eee3"/>
          <path d="M20 -29 L20 -5 L5 -5Z" fill="#c9d9d9"/>
        </g>
      </svg>
      <svg className="landscape" viewBox="0 0 400 860" preserveAspectRatio="none">
        <g stroke="#e8e9ce" strokeLinecap="round">
          <path className="glint" d="M242 654 h29" opacity=".6"/>
          <path className="glint" d="M285 671 h20" opacity=".5"/>
          <path className="glint" d="M221 714 h38" opacity=".65"/>
        </g>
      </svg>
    </div>
  );
}
