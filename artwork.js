/* Original vector artwork. The two lanes use a shared station coordinate. */
const Art = (() => {
  const paints = [
    ['#ffad49','#ff6715','#d53706','#8d2109'],
    ['#75caff','#338aff','#1751cc','#102c7a']
  ];
  function car(i, type = 'wedge', id = 'car'+i) {
    const [light,paint,shade,dark] = paints[i];
    const roof = type === 'block' ? 77 : type === 'bullet' ? 38 : 63;
    const tip = type === 'block' ? 77 : 20;
    const top = 110-roof, end = 110-tip;
    const line = (x) => top + (end-top)*(x-23)/240;
    const stripe = (x,w) => `<path fill="#fff8e7" d="M${x} ${line(x)}l38 -22 ${w} ${line(x+w)-line(x)} -38 22Z"/>`;
    function wheel(x,y,far=false) {
      return `<g transform="translate(${x} ${y}) skewY(4)">
        <path d="M-28 0Q-28 -30 -8 -36L7 -41C45 -45 48 17 19 25L6 30Z" fill="url(#${id}rubber)"/>
        <ellipse rx="27" ry="31" fill="#151820" stroke="#343a42" stroke-width="2"/>
        <ellipse rx="21" ry="25" fill="none" stroke="#4b5057" stroke-width="1.5" stroke-dasharray="2 2"/>
        <ellipse rx="17" ry="20" fill="#080c12" stroke="#090c10" stroke-width="3"/>
        <ellipse rx="13" ry="16" fill="#292d35" stroke="#414752" stroke-width="1.5"/>
        <ellipse rx="7.5" ry="9" fill="url(#${id}rim)" stroke="#0c1015" stroke-width="2"/>
        <ellipse rx="3" ry="4" fill="#777e86"/><path d="M-20 -17Q-9 -34 10 -25" fill="none" stroke="#fff" opacity=".25"/>
        </g>`;
    }
    return `<svg class="car-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 -5 322 166" aria-hidden="true">
      <defs>
        <linearGradient id="${id}rubber" x2=".2" y2="1"><stop stop-color="#131721"/><stop offset=".18" stop-color="#505663"/><stop offset=".42" stop-color="#1b2026"/><stop offset="1" stop-color="#05080b"/></linearGradient>
        <linearGradient id="${id}rim" x2=".4" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#838a8f"/></linearGradient>
        <linearGradient id="${id}body" x1="0" y1=".6" x2=".65" y2="0"><stop stop-color="${shade}"/><stop offset=".46" stop-color="${paint}"/><stop offset="1" stop-color="${light}"/></linearGradient>
        <linearGradient id="${id}hood" x2=".1" y2="1"><stop stop-color="${light}"/><stop offset=".6" stop-color="${paint}"/><stop offset="1" stop-color="${shade}"/></linearGradient>
        <radialGradient id="${id}shadow"><stop stop-color="#1c1e22" stop-opacity=".54"/><stop offset="1" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse cx="157" cy="124" rx="161" ry="28" fill="url(#${id}shadow)"/>
      ${wheel(108,78,true)}${wheel(264,86,true)}
      <path fill="${dark}" d="M24 105L263 120 301 97 301 ${end-22} 24 ${top}Z"/>
      <path fill="url(#${id}body)" d="M23 ${top} L263 ${end} 263 118 23 103Z"/>
      <path fill="url(#${id}hood)" d="M23 ${top}l38 -22L301 ${end-22} 263 ${end}Z"/>
      ${stripe(126,22)}${stripe(154,8)}
      <path fill="#fff8e7" d="M126 ${line(126)}L148 ${line(148)}V111L126 109Z M154 ${line(154)}L162 ${line(162)}V112L154 111Z"/>
      <path d="M24 ${top+1}L263 ${end+1} 300 ${end-21}" fill="none" stroke="white" stroke-opacity=".6" stroke-width="2.5"/>
      <path d="M263 ${end+3}L301 ${end-19}V94L263 116Z" fill="${shade}"/>
      <path d="M271 103l23 -13" stroke="${dark}" stroke-width="4"/>
      <path d="M23 99L261 114" stroke="${dark}" stroke-opacity=".65" stroke-width="4"/>
      ${wheel(59,103)}${wheel(214,112)}
    </svg>`;
  }
  function forest(seed, count, base, size, color, hill) {
    let result = '';
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let j=0;j<count;j++) {
      const x = Math.round(j/count*1100 - 40);
      const y = Math.round(base + hill(x));
      const h = Math.round((0.38 + rand() * 0.8) * size);
      result += `<use href="#pine" transform="translate(${x} ${y}) scale(${(h/100).toFixed(2)})"/>`;
    }
    return `<g fill="${color}">${result}</g>`;
  }
  const lanePath = 'M-60 -19 L375 217 Q432 248 500 248 H1050';
  function stage() {
    return `<svg viewBox="0 0 1000 386" preserveAspectRatio="none" role="img" aria-label="Two cars on a downhill track in the mountains. Car A in the far lane, car B in the near lane." xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#93cbd5"/><stop offset=".42" stop-color="#ffedca"/><stop offset="1" stop-color="#f6b776"/></linearGradient>
      <linearGradient id="asphalt" x2="0" y2="1"><stop stop-color="#647581"/><stop offset="1" stop-color="#394a58"/></linearGradient>
      <linearGradient id="rock" x2=".3" y2="1"><stop stop-color="#7395a3"/><stop offset="1" stop-color="#b9c7be"/></linearGradient>
      <pattern id="checks" width="16" height="16" patternUnits="userSpaceOnUse"><path fill="#fff" d="M0 0h16v16H0Z"/><path fill="#192735" d="M0 0h8v8H0ZM8 8h8v8H8Z"/></pattern>
      <pattern id="bridge" width="96" height="92" patternUnits="userSpaceOnUse"><path fill="none" stroke="#152936" stroke-width="7" d="M4 0v92M4 0l92 92M96 0L4 92M0 89h96"/></pattern>
      <path id="pine" d="M-2 0v-15l-23 4 11-13-8 2 11-14-8 2 10-14-7 1 10-15-6 2 8-16-4 2 8-26 8 26-4-2 8 16-6-2 10 15-7-1 10 14-8-2 11 14-8-2 11 13-23-4V0Z"/>
      <path id="rail" d="${lanePath}" fill="none"/>
      <g id="lane">
        <use href="#rail" stroke="#142332" stroke-width="10" transform="translate(0 4)"/>
        <use href="#rail" stroke="#a7b4ba" stroke-width="5"/>
        <use href="#rail" stroke="#fff9ec" stroke-width="2" transform="translate(0 -2)"/>
      </g>
    </defs>
    <path d="M0 0H1000V386H0Z" fill="url(#sky)"/>
    <circle cx="716" cy="93" r="69" fill="#fff3c8" opacity=".26"/>
    <circle cx="716" cy="93" r="52" fill="#fff6cf"/>
    <g fill="#fff9e5" opacity=".78">
      <path d="M0 47h151q-18-10-35-8-24-22-59-7-21-9-57 2ZM251 67h156q-17-9-41-9-30-21-68-3-24-4-47 12ZM749 66h251V44q-28-11-54-2-53-27-90 6-29-2-45 10Z"/>
      <path d="M525 92h179l-81-6-13-5-48 5ZM69 67h137l-81-4Z"/>
    </g>
    <path fill="#b8c6be" d="M0 93l151-20 47 24 55-16 48 27 62-8 54 16 67-21 92 34 135-25 26 9 60-30 65 17 138-48v245H0Z"/>
    <path fill="url(#rock)" d="M0 136L115 91l56 12 49-30 68 45 44 17 130-89 24 18 20-5 92 74 46-20 67 36 53-28 76-42 44 23L1000 73v196H0Z"/>
    <path fill="#647f91" d="M462 46l-29 64-41 16-21 30-67 5 28-26ZM506 59l-7 26-24 16-13-5ZM220 73l-23 34-84 35 42-34ZM840 79l-15 34-75 36Z"/>
    <path fill="#fff7e7" d="M388 97l74-51 24 18 20-5 49 40-44-22 7 14-28-15-20 13 4-13-13-10-28 33 2-12ZM184 95l36-22 33 22-29-10-8 8-5-6ZM794 105l46-26 44 23-36-10-12 8-4-8Z"/>
    <path fill="#799994" d="M0 99l99 34 55-19 73 6 101 54 90-25 36-4 50-21 70 27 60 9 93-20 68 10 78-24 127-31v210H0Z"/>
    <path fill="#527e79" d="M0 123Q185 100 369 197Q481 142 636 194Q795 129 1000 121V330H0Z"/>
    ${forest(23,235,216,35,'#527e79', x=>-72*Math.pow(Math.abs(x-490)/530,2)-15*Math.sin(x/60))}
    <path fill="#356359" d="M0 156Q185 154 389 236Q509 177 664 230Q836 163 1000 158V386H0Z"/>
    ${forest(11,175,251,60,'#356359', x=>-93*Math.pow(Math.abs(x-470)/550,2)-11*Math.sin(x/43))}
    <path fill="#214a45" d="M0 169L370 292 723 272 1000 186V386H0Z"/>
    ${forest(577,115,307,98,'#214a45', x=>-105*Math.pow(Math.abs(x-510)/540,2))}
    <g fill="#163c38"><use href="#pine" transform="translate(971 290) scale(2.5)"/><use href="#pine" transform="translate(927 298) scale(1.8)"/><use href="#pine" transform="translate(998 290) scale(2.8)"/></g>
    <path fill="none" stroke="#314950" stroke-width="2.5" stroke-linecap="round" d="M590 43q7 0 11 5 3-7 11-9M621 29q4 0 8 4 3-5 8-6M622 55q5 0 8 4 1-5 6-6"/>
    <path fill="url(#bridge)" d="M0 113L398 330H1000V386H0Z"/>
    <path fill="#1e3242" d="M907 243V139h12v105Z"/>
    <path fill="url(#asphalt)" d="M-60 -19L375 217Q432 248 500 248H1050v84H468Q400 332 343 301L-92 65Z"/>
    <use href="#lane"/>
    <use href="#rail" stroke="#233442" stroke-width="9" transform="translate(-8 22)"/>
    <use href="#rail" stroke="#8798a0" stroke-width="3" transform="translate(-8 20)"/>
    <use href="#lane" transform="translate(-16 42)"/>
    <use href="#rail" stroke="#233442" stroke-width="9" transform="translate(-24 64)"/>
    <use href="#rail" stroke="#8798a0" stroke-width="3" transform="translate(-24 62)"/>
    <use href="#rail" stroke="#112132" stroke-width="20" transform="translate(-32 93)"/>
    <use href="#lane" transform="translate(-32 84)"/>
    <path d="M907 249l-32 81" fill="none" stroke="#f4f0df" stroke-width="7"/>
    <path d="M0 0h24v78H0Z" fill="url(#checks)" transform="translate(887 251) skewX(-21)"/>
    <path d="M153 97l-32 67" stroke="#ffcf69" stroke-width="5"/>
    <g id="racer0"></g><g id="racer1"></g>
    <g transform="translate(852 135)">
      <path fill="#112233" d="M-5 0h100v37H-5Z M1 36h12v168H1Z"/>
      <path fill="#455464" d="M3 38h4v155h-4Z"/>
      <path fill="url(#checks)" d="M-5 -12h100V2H-5Z"/>
      <text x="45" y="26" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="21" letter-spacing="1.5" fill="white">FINISH</text>
    </g>
    ${forest(92,70,426,99,'#11302d', x=>-99*Math.pow(Math.max(0,360-x)/360,1.45))}
    </svg>`;
  }
  function racer(i) {
    const [light,paint,shade,dark] = paints[i];
    const tires = [17,72].map(x=>`<g transform="translate(${x} -10)"><circle r="11" fill="#111923" stroke="#070c10" stroke-width="2"/><circle r="6" fill="#3d4651"/><circle r="3.8" fill="#e0e4e2"/></g>`).join('');
    return `<g transform="translate(-92 0)">
      <ellipse fill="#0e1921" opacity=".5" cx="46" cy="-2" rx="50" ry="6"/>
      <path fill="#121b26" d="M6-11V-28H78V-9Z"/>
      <path stroke="${dark}" stroke-width="1.5" fill="${paint}" d="M0-34L92-17V-7H0Z"/>
      <path fill="${light}" d="M0-34l8-7 90 17-6 7Z"/>
      <path fill="#fff4d7" d="M56-24l8-7 7 2-8 7v11h-7Z"/>
      <path fill="${shade}" d="M92-17l6-7v10l-6 7Z"/>
      <text x="40" y="-11" fill="white" font-family="Arial,sans-serif" font-weight="900" font-style="italic" font-size="18" text-anchor="middle">${i?'B':'A'}</text>
      ${tires}</g>`;
  }
  function position(i, progress, transition) {
    // Compress the long flat so that the ramp and two cars remain readable.
    const p = Math.min(1, Math.max(0, (progress-transition) / (1-transition)));
    const u = Math.min(progress/transition,1);
    const xx = progress < transition ? 153+347*u : 500+400*p;
    const k = Math.max(0,(xx-375)/125);
    const y = xx < 375 ? 217+(xx-375)*236/435 : xx < 500 ? 248-31*(1-k)**2 : 248;
    const a = xx < 375 ? 28.5 : xx<500 ? Math.atan(.496*(1-k))*180/Math.PI : 0;
    return `translate(${xx-12-i*16} ${y+33+i*42}) rotate(${a})`;
  }
  return {car, stage, racer, position};
})();
