// The decorative sky lives behind Earth. The report layer uses the globe's
// projected groups directly, including its collision and freshness decisions.
(function (root) {
  'use strict';
  const words = {
    en: ['View details', 'Close', 'Forecasts'],
    zh: ['查看详情', '关闭', '天气预报'],
    es: ['Ver detalles', 'Cerrar', 'Pronóstico'],
    fr: ['Voir les détails', 'Fermer', 'Prévisions'],
    it: ['Vedi dettagli', 'Chiudi', 'Previsioni'],
    ja: ['詳細を見る', '閉じる', '天気予報']
  };
  function field(host, disc, sky, signal) {
    const hero = host.closest('.main-hero');
    const pixels = document.createElement('canvas');
    const light = document.createElement('div');
    pixels.className = 'orbit-field';
    light.className = 'orbit-light';
    pixels.ariaHidden = light.ariaHidden = 'true';
    host.insertBefore(pixels, disc);
    host.insertBefore(light, disc);
    const context = pixels.getContext('2d');
    let enabled = false, earthX = 0;
    function reset() {
      light.style.opacity = 0;
      sky.style.transform = pixels.style.transform = '';
      disc.style.removeProperty('--rim-x');
      disc.style.removeProperty('--rim-y');
    }
    hero.addEventListener('pointermove', e => {
      if (!enabled || e.pointerType !== 'mouse') return;
      const box = host.getBoundingClientRect();
      const x = e.clientX - box.left, y = e.clientY - box.top;
      const dx = x / box.width - .5, dy = y / box.height - .5;
      light.style.opacity = 1;
      light.style.transform = 'translate3d(' + (x - 140) + 'px,' + (y - 140) + 'px,0)';
      sky.style.transform = 'translate3d(' + dx * 12 + 'px,' + dy * 8 + 'px,0)';
      pixels.style.transform = 'translate3d(' + dx * -8 + 'px,' + dy * -5 + 'px,0)';
      disc.style.setProperty('--rim-x', Math.max(-14, Math.min(14, (x - earthX) * .075)) + 'px');
      disc.style.setProperty('--rim-y', dy * 30 + 'px');
    }, { signal, passive: true });
    hero.addEventListener('pointerleave', reset, { signal });
    return {
      motion(on) { enabled = on; if (!on) reset(); },
      resize(w,h,cx,cy,r,ratio,day,mobile) {
        earthX = cx;
        if (!context) return;
        pixels.width = Math.round(w * ratio);
        pixels.height = Math.round(h * ratio);
        const c = context;
        c.setTransform(ratio,0,0,ratio,0,0);
        c.fillStyle = c.strokeStyle = day ? '#007770' : '#68f4d9';
        const step = mobile ? 9 : 11;
        // Stable, gently undulating bands of pixels along the horizon.
        for (let i = 0; i * step < w; i++) {
          const x = i * step;
          const crest = .91 + .058 * Math.sin(x / 115) + .025 * Math.cos(x / 47);
          for (let j = 0; j * step < h; j++) {
            const y = j * step;
            const noise = Math.abs(Math.sin(i * 42.732 + j * 8.23) * 415.27) % 1;
            const band = Math.exp(-(((y / h - crest) * 10) ** 2));
            const edge = Math.min(1, Math.abs(x - cx) / r);
            if (noise > .015 + band * .56 * edge) continue;
            c.globalAlpha = (.04 + .29 * band * (noise + .15)) * (mobile ? .65 : 1);
            c.fillRect(x,y,step - 2,step - 2);
          }
        }
        for (let x=28; x<w; x+=88) for (let y=30; y<h; y+=88) {
          c.globalAlpha = x < cx - r * 1.7 ? .09 : .28;
          c.fillRect(x-3,y,7,1);
          c.fillRect(x,y-3,1,7);
        }
        c.translate(cx,cy);
        for (let i=0; i<180; i++) {
          c.rotate(Math.PI / 90);
          c.globalAlpha = i % 5 ? .22 : .62;
          c.fillRect(0,1.08*r,1,i % 5 ? 3 : 7);
        }
      }
    };
  }

  function create(host, disc, sky, tooltip, lang, select, freeze) {
    const abort = new AbortController();
    const signal = abort.signal;
    const art = field(host,disc,sky,signal);
    const symbols = root.NDHazardMarkers;
    const [details,close] = words[lang] || words.en;
    const tags = [];
    let active, timer, width, height, center, small;
    tooltip.classList.add('orbit-detail');
    tooltip.setAttribute('role','group');
    const heading = document.createElement('strong');
    const label = document.createElement('span');
    const source = document.createElement('small');
    const action = document.createElement('button');
    const dismiss = document.createElement('button');
    action.type = dismiss.type = 'button';
    action.className = 'orbit-open';
    dismiss.className = 'orbit-dismiss';
    dismiss.setAttribute('aria-label',close);
    dismiss.textContent = '×';
    tooltip.append(heading,label,source,action,dismiss);
    function hide() {
      clearTimeout(timer);
      if (!active) return;
      active = null;
      tooltip.hidden = true;
      host.removeAttribute('data-hover');
      freeze(false);
    }
    function leave() {
      clearTimeout(timer);
      if (active && !active.pinned && !tooltip.contains(document.activeElement)) timer = setTimeout(hide,260);
    }
    function show(group, pinned = false, trigger) {
      clearTimeout(timer);
      if (active && active.group.rows[0] === group.rows[0]) {
        active.pinned ||= pinned;
        return;
      }
      if (!pinned && active?.pinned) return;
      active = {group,pinned,trigger};
      freeze(true);
      host.setAttribute('data-hover','');
      const row = group.rows[0];
      heading.textContent = row.typeLabel;
      label.textContent = row.label;
      source.textContent = symbols.describe(row,lang);
      action.textContent = (group.rows.length > 1 ? symbols.title(lang) + ' · ' + group.rows.length : details) + ' →';
      tooltip.hidden = false;
      const tw = tooltip.offsetWidth, th = tooltip.offsetHeight;
      const left = Math.min(width-tw-8,Math.max(small ? 8 : width * .54,group.x-tw/2));
      const top = group.y > th+21 ? group.y-th-16 : group.y+16;
      tooltip.style.left = left + 'px';
      tooltip.style.top = Math.max(6,Math.min(height-th-6,top)) + 'px';
    }
    function closePanel() {
      const trigger = active?.trigger;
      hide();
      trigger?.focus({preventScroll:true});
    }
    action.onclick = () => {
      const rows = active.group.rows;
      hide();
      if (rows.length === 1) root.location.hash = rows[0].href;
      else select(rows);
    };
    dismiss.onclick = closePanel;
    tooltip.onpointerenter = () => clearTimeout(timer);
    tooltip.onpointerleave = leave;
    document.addEventListener('keydown',event => {
      if (event.key === 'Escape' && active) closePanel();
    },{signal});
    document.addEventListener('pointerdown',event => {
      if (active && !tooltip.contains(event.target)) hide();
    },{signal});
    host.addEventListener('focusout',e => {
      if (active && !tooltip.contains(e.relatedTarget) && !e.relatedTarget?.closest('.orbit-tag')) hide();
    },{signal});
    for (let i=0;i<4;i++) {
      const tag = document.createElement('button');
      tag.type = 'button';
      tag.hidden = true;
      tag.className = 'orbit-tag';
      tag.onpointermove = e => { if (e.pointerType === 'mouse') show(tag.group,false,tag); };
      tag.onpointerleave = leave;
      tag.onclick = e => {
        show(tag.group,true,tag);
        if (!e.detail) action.focus({preventScroll:true});
      };
      tag.onfocus = () => { if (tag.matches(':focus-visible')) freeze(true); };
      tag.onblur = () => { if (!active) freeze(false); };
      host.insertBefore(tag,tooltip);
      tags.push(tag);
    }

    function draw(c, groups, r, cy, scroll) {
      const max = small ? 2 : width < 1100 ? 3 : 4;
      const used = new Set();
      const pad = small ? 9 : Math.max(20,(width - 1360)/2);
      const tagWidth = Math.round(small ? Math.min(131,width*.34) : Math.min(158,width*.17));
      const left = small ? pad : Math.max(width * .54,center-r-tagWidth*.55);
      const right = Math.min(width-pad-tagWidth,center+r-tagWidth*.45);
      const positions = small ? [[left,-.65],[right,.38]] :
        [[left,-.6],[right,-.36],[left,.53],[right,.54]];
      tags.forEach((tag,i) => {
        if (i>=max || scroll>.27 || !groups.length) { tag.hidden=true; return; }
        const [x,offset] = positions[i];
        // Find a free slot along the limb. Retain it during rotation unless
        // a marker would slide behind the label. Always favor the marker.
        const ideal = small && x === left ? 24 : Math.min(height-87,Math.max(23,cy+offset*r));
        const near = groups.filter(g => g.x >= x-18 && g.x <= x+tagWidth+18);
        const slots = small ? [0,-8,8,-16,16,-24,24,-32,32,-40,40,-48,48,-56,56,-64,64,-72,72,-80,80] :
          [0,-20,20,-40,40,-60,60,-80,80];
        const shift = [tag.shift || 0, ...slots].find(d => {
          const y = ideal+d;
          return y >= (x === left ? 23 : 83) && y <= height-76 &&
            (small || (offset < 0 ? y < cy-24 : y > cy+24)) &&
            near.every(g => Math.abs(g.y-y) > 38);
        });
        if (shift === undefined) { tag.hidden=true; return; }
        tag.shift = shift;
        const y = ideal+shift;
        const end = x===left ? x+tagWidth : x;
        const eligible = g => !used.has(g) && Math.abs(g.y-y) < r*.88 &&
          (x===left ? g.x > end+10 && g.x < center+r*.25 : g.x < end-10 && g.x > center-r*.25);
        // Keep each label stable while its geographic anchor moves.
        let group = groups.find(g => g.rows[0].key===tag.key && eligible(g));
        if (!group) group = groups.find(g=>eligible(g) && !g.rows[0].overdue) || groups.find(eligible);
        tag.hidden = !group;
        if (!group) return;
        used.add(group);
        tag.group=group;
        const row=group.rows[0];
        if (tag.key!==row.key || tag.row!==row) {
          tag.key=row.key;
          tag.row=row;
          const parts=row.label.split(' · ');
          const text=document.createElement('span');
          const place=document.createElement('small');
          text.textContent = (row.overdue ? '◷ ' : '') + parts[0];
          const location = row.placeLabel || parts[1] || row.typeLabel;
          place.textContent = row.kind === 'quake' && location.length > 20 ?
            location.split(', ').pop() : location;
          text.append(place);
          tag.innerHTML=symbols.symbol(row.type);
          tag.append(text);
          tag.setAttribute('aria-label',row.label+' · '+symbols.describe(row,lang));
          tag.classList.toggle('is-urgent',!row.overdue && row.level==='red');
        }
        const transform='translate3d('+Math.round(x)+'px,'+Math.round(y-21)+'px,0)';
        if (tag.position!==transform) tag.position=tag.style.transform=transform;
        if (tag.size!==tagWidth) { tag.size=tagWidth; tag.style.width=tagWidth+'px'; }
        c.save();
        c.strokeStyle='rgba(103,229,211,.88)';
        c.lineWidth=1.15;
        c.beginPath();
        c.moveTo(end,y);
        c.lineTo((group.x+end)/2,y);
        c.lineTo(group.x,group.y);
        c.stroke();
        c.restore();
      });
    }
    return {
      draw, hide, show, leave, motion:art.motion,
      resize(w,h,cx,cy,r,ratio,day,mobile) {
        hide();
        width=w; height=h; center=cx; small=mobile;
        for (const tag of tags) tag.shift = 0;
        art.resize(w,h,cx,cy,r,ratio,day,mobile);
      },
      destroy() { clearTimeout(timer); abort.abort(); }
    };
  }
  root.NDHeroOverlay={ create, forecast:lang=>(words[lang]||words.en)[2] };
})(window);
