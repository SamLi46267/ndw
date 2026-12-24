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
  // Render the sky, topography and cursor on the globe's existing frame clock.
  // These are decorative layers. They never move or recolor a geographic point.
  function field(host, disc, sky, signal) {
    const hero = host.closest('.main-hero');
    const pixels = document.createElement('canvas');
    pixels.className = 'orbit-field';
    pixels.setAttribute('aria-hidden','true');
    host.insertBefore(pixels, disc);
    const c = pixels.getContext('2d');
    const tau = Math.PI*2;
    const trail = [];
    let columns, weights, cells;
    const stepSize = () => small ? 10 : 14;
    let width, height, cx, day, small, enabled = false;
    let target, px = 0, py = 0, previous = 0;
    function reset() {
      target = null;
      sky.style.transform = '';
      disc.style.removeProperty('--rim-x');
      disc.style.removeProperty('--rim-y');
    }
    function track(e) {
      if (!enabled || !width || !e.isPrimary) return;
      const box = host.getBoundingClientRect();
      const x = e.clientX-box.left, y = e.clientY-box.top;
      if (x<0 || x>width || y<0 || y>height) return reset();
      if (!target) { px=x; py=y; }
      target = {x,y};
    }
    hero.addEventListener('pointermove',track,{signal,passive:true});
    hero.addEventListener('pointerdown',track,{signal,passive:true});
    hero.addEventListener('pointerup',e=>{ if (e.pointerType!=='mouse') reset(); },{signal});
    hero.addEventListener('pointerleave',reset,{signal});
    hero.addEventListener('pointercancel',reset,{signal});

    // A short trail of quantized light. Each cell fades at its own rate
    // after the pointer has passed. Only visit cells near recent samples.
    function cursor(time, surface, r, cy) {
      const dt = Math.max(0,time-previous);
      previous = time;
      if (target) {
        const ease = 1-Math.exp(-dt/66);
        px += (target.x-px)*ease;
        py += (target.y-py)*ease;
        sky.style.transform = 'translate3d('+((px/width-.5)*16)+'px,'+((py/height-.5)*12)+'px,0)';
        disc.style.setProperty('--rim-x', Math.max(-16,Math.min(16,(px-cx)*.08))+'px');
        disc.style.setProperty('--rim-y', (py/height-.5)*36+'px');
        trail.push({x:px,y:py,t:time});
      }
      while (trail.length && (trail.length>12 || time-trail[0].t>490)) trail.shift();
      if (!trail.length) return;
      const step=stepSize();
      let used=0;
      for (const p of trail) {
        const life = (1-(time-p.t)/500)**2;
        const ix = Math.floor(p.x/step), iy = Math.floor(p.y/step);
        for (let j=iy-6;j<=iy+6;j++) for (let i=ix-6;i<=ix+6;i++) {
          const dx=i+.5-p.x/step, dy=j+.5-p.y/step;
          const weight=life*(1-(dx*dx+dy*dy)/42);
          if (weight<=0 || i<0 || i>=columns || j<0 || j*step>=height) continue;
          const key=j*columns+i;
          if (!weights[key]) cells[used++]=key;
          weights[key]=Math.max(weights[key],weight);
        }
      }
      const ink=day?'#00858a':'#6affdc';
      surface.save();
      surface.fillStyle=ink;
      for (let k=0; k<used; k++) {
        const key=cells[k], i=key%columns, j=Math.floor(key/columns);
        const weight=weights[key];
        weights[key]=0;
        const n = Math.abs(Math.sin(i*39.13+j*11.77)*193.41)%1;
        if (weight < n*.6) continue;
        const onEarth=(i*step-cx)**2+(j*step-cy)**2<r*r;
        surface.globalAlpha=weight*(.1+n*.4)*(onEarth ? .38 : day ? .6 : 1);
        surface.fillRect(i*step,j*step,step-1,step-1);
      }
      if (target) {
        const bloom=surface.createRadialGradient(px,py,0,px,py,step*9);
        bloom.addColorStop(0,ink+'44');
        bloom.addColorStop(1,ink+'00');
        surface.globalAlpha=Math.hypot(px-cx,py-cy)<r ? .38 : .75;
        surface.fillStyle=bloom;
        surface.fillRect(px-step*9,py-step*9,step*18,step*18);
      }
      surface.restore();
    }

    // Layered contour lines with a traveling crest. Cut the raster density on phones.
    function terrain(t,scroll) {
      const step=Math.max(small?7:9,Math.ceil(width/220));
      const depth=small?height*.22:Math.min(150,height*.28);
      const base=height+scroll*depth*.45;
      const scan=(t*.108%1.52)-.26;
      const drift=target?(px/width-.5)*24:0;
      for (let layer=0; layer<3; layer++) {
        const phase=t*(.24+layer*.13)+layer*2.8;
        const offset=drift*(layer+1)*.32;
        const ridge = x => {
          const u=(x+offset)/width;
          return base-depth*(.68-.21*layer+.16*Math.sin(u*12+phase)
            +.085*Math.cos(u*24-phase*1.3)+.04*Math.sin(u*64+phase));
        };
        c.lineWidth=1;
        c.strokeStyle=day?'#147987':layer===1?'#51ffe3':'#4ba6d8';
        for (let row=0; row<7; row++) {
          c.globalAlpha=(row===0 ? .66 : .24-row*.027)*(small ? .58 : 1);
          c.beginPath();
          for (let x=-step; x<=width+step; x+=step) {
            const rel=x/width;
            const y=ridge(x)+row*(4+layer*1.4+2*Math.sin(rel*18-phase));
            c.lineTo(x,y);
          }
          c.stroke();
          if (!row) {
            // Wash below each contour, fading before the next section.
            c.lineTo(width,base);
            c.lineTo(0,base);
            const haze=c.createLinearGradient(0,base-depth,0,base);
            haze.addColorStop(0,c.strokeStyle+'5c');
            haze.addColorStop(1,c.strokeStyle+'00');
            c.fillStyle=haze;
            c.fill();
          }
        }
        c.fillStyle=c.strokeStyle;
        for (let x=0; x<width; x+=step) {
          const wave=Math.max(0,1-Math.abs(x/width-scan)/.16);
          const start=Math.floor(ridge(x)/step);
          for (let j=0; j<8; j++) {
            const noise = Math.abs(Math.sin(x*1.31+(start+j)*17.29)*169.13)%1;
            if (noise<.44+j*.041) continue;
            c.globalAlpha=(.21+.42*wave)*noise*(1-j/9)*(small ? .6 : 1);
            const size=noise>.82 ? step-1 : step*.45;
            c.fillRect(x,(start+j)*step,size,size);
          }
        }
      }
    }
    function orbit(r,cy,t) {
      c.save();
      c.translate(cx,cy);
      c.strokeStyle=c.fillStyle=day?'#006276':'#73ffe1';
      for (let i=0;i<120;i++) {
        c.rotate(tau/120);
        c.globalAlpha=i%5 ? .22:.66;
        c.fillRect(0,r*1.078,1,i%5?3:7);
      }
      c.rotate(-.39);
      for (let i=0; i<2; i++) {
        const a=r*(i?1.48:1.32), b=r*(i ? .77:.69);
        const angle=(i?Math.PI:0)+t*(i?-.37:.49);
        for(let j=0;j<14;j++) {
          const end=angle-j*.042*(i?-1:1);
          c.beginPath();
          c.ellipse(0,0,a,b,0,end-.042,end);
          c.lineWidth=1.6;
          c.globalAlpha=.82*(1-j/14);
          c.stroke();
        }
        c.globalAlpha=.9;
        c.fillRect(a*Math.cos(angle)-2,b*Math.sin(angle)-2,4,4);
      }
      c.restore();
    }
    return {
      motion(on) {
        enabled=on;
        if (!on) { reset(); trail.length=0; }
      },
      resize(w,h,x,ratio,light,mobile) {
        width=w; height=h; cx=x; day=light; small=mobile;
        if (!c) return;
        columns=Math.ceil(w/stepSize());
        const size=columns*Math.ceil(h/stepSize());
        weights=new Float32Array(size);
        cells=new Uint32Array(size);
        const density=Math.min(1.25,ratio);
        pixels.width=Math.round(w*density);
        pixels.height=Math.round(h*density);
        c.setTransform(density,0,0,density,0,0);
        reset();
        trail.length=0;
      },
      paint(r,cy,scroll,time,surface) {
        if (!c) return;
        c.clearRect(0,0,width,height);
        c.save();
        terrain(time/1000,scroll);
        orbit(r,cy,time/1000);
        if (enabled) cursor(time,surface,r,cy);
        c.restore();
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
    let active, timer, width, height, center, small, light, animate = false;
    tooltip.classList.add('orbit-detail');
    tooltip.setAttribute('role','group');
    const heading = document.createElement('strong');
    const label = document.createElement('span');
    const source = document.createElement('small');
    const position = document.createElement('small');
    position.className = 'orbit-coords';
    const action = document.createElement('button');
    const dismiss = document.createElement('button');
    action.type = dismiss.type = 'button';
    action.className = 'orbit-open';
    dismiss.className = 'orbit-dismiss';
    dismiss.setAttribute('aria-label',close);
    dismiss.textContent = '×';
    tooltip.append(heading,label,position,source,action,dismiss);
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
        if (pinned && !active.pinned) {
          active.pinned = true;
          active.trigger = trigger;
          freeze(true);
        }
        return;
      }
      if (!pinned && active?.pinned) return;
      active = {group,pinned,trigger};
      // Only an explicit selection holds the Earth still. A hover card
      // keeps its own report and screen position as the surface turns.
      if (pinned) freeze(true);
      host.setAttribute('data-hover','');
      const row = group.rows[0];
      heading.textContent = row.typeLabel;
      label.textContent = row.label;
      position.textContent = Math.abs(row.lat).toFixed(2)+'° '+(row.lat<0?'S':'N')+'   /   '+
        Math.abs(row.lon).toFixed(2)+'° '+(row.lon<0?'W':'E');
      source.textContent = symbols.describe(row,lang);
      action.textContent = (group.rows.length > 1 ? symbols.title(lang) + ' · ' + group.rows.length : details) + ' →';
      tooltip.hidden = false;
      const tw = tooltip.offsetWidth, th = tooltip.offsetHeight;
      // Open next to a label, never beneath the pointer that opened it.
      // Markers without a label still anchor to the projected coordinates.
      const x = trigger?.cx ?? group.x;
      const y = trigger?.cy ?? group.y;
      const gap = trigger ? trigger.offsetHeight / 2 + 8 : 16;
      const left = Math.min(width-tw-8,Math.max(small ? 8 : width * .54,x-tw/2));
      const top = y > th+gap+6 ? y-th-gap : y+gap;
      tooltip.style.left = left + 'px';
      const clampedTop = Math.max(6,Math.min(height-th-6,top));
      tooltip.style.top = clampedTop + 'px';
      // Expand from the selected report rather than a fixed screen corner.
      const anchorX = Math.max(0,Math.min(tw,x-left));
      const anchorY = Math.max(0,Math.min(th,y-clampedTop));
      tooltip.style.transformOrigin = anchorX+'px '+anchorY+'px';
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
      tag.style.setProperty('--index',i);
      tag.style.transformOrigin = i%2 ? 'left' : 'right';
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

    function draw(c, groups, r, cy, scroll, time) {
      art.paint(r,cy,scroll,time,c);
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
        const focused=active?.group.rows[0].key===row.key || document.activeElement===tag;
        if (tag.classList.contains('is-tracked') !== focused) tag.classList.toggle('is-tracked',focused);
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
        tag.cx = x + tagWidth / 2;
        tag.cy = y;
        const transform='translate3d('+Math.round(x)+'px,'+Math.round(y-21)+'px,0)';
        if (tag.position!==transform) tag.position=tag.style.transform=transform;
        if (tag.size!==tagWidth) { tag.size=tagWidth; tag.style.width=tagWidth+'px'; }
        c.save();
        const distance = Math.hypot((group.x-end)/2,group.y-y);
        const length = Math.abs(group.x-end)/2+distance;
        const reveal = animate && time>0 && !focused ? Math.max(0,Math.min(1,(time-90*i)/370)) : 1;
        const tone = light ? '#086e76' : '#77f3da';
        c.strokeStyle=tone;
        c.globalAlpha=focused?1:.76;
        c.lineWidth=focused?1.8:1.15;
        if (reveal<1) c.setLineDash([length*reveal,length+1]);
        c.beginPath();
        c.moveTo(end,y);
        c.lineTo((group.x+end)/2,y);
        c.lineTo(group.x,group.y);
        c.stroke();
        if (animate && reveal===1) {
          // A signal travels from a real report up its leader line.
          const travel = (time/3100+i*.26)%1;
          const d = travel*length;
          const mid = (group.x+end)/2;
          const t = Math.min(1,d/distance);
          const dx = group.x+(mid-group.x)*t+Math.sign(end-mid)*Math.max(0,d-distance);
          const dy = group.y+(y-group.y)*t;
          c.globalAlpha = Math.sin(travel*Math.PI);
          c.fillStyle = light ? '#073e5a' : '#e5fffd';
          c.fillRect(dx-1.7,dy-1.7,3.4,3.4);
        }
        if (focused) {
          c.setLineDash([]);
          c.beginPath();
          c.arc(group.x,group.y,17,0,Math.PI*2);
          c.stroke();
        }
        c.restore();
      });
    }
    return {
      draw, hide, show, leave,
      motion(on) {
        animate = on;
        host.closest('.main-hero').classList.toggle('orbit-still',!on);
        art.motion(on);
      },
      resize(w,h,cx,cy,r,ratio,day,mobile) {
        hide();
        width=w; height=h; center=cx; small=mobile;
        for (const tag of tags) tag.shift = 0;
        light=day;
        art.resize(w,h,cx,ratio,day,mobile);
      },
      destroy() { clearTimeout(timer); abort.abort(); }
    };
  }
  root.NDHeroOverlay={ create, forecast:lang=>(words[lang]||words.en)[2] };
})(window);
