// Map symbols live in screen space. Each group is anchored to a real report.
// Grouping never changes a coordinate, a source count or the visible records list.
(function (root) {
  'use strict';

  // Stroke paths in a shared 20 x 20 viewBox for the canvas and the legend.
  const icons = {
    EQ: ['#ffda86', 'M1 11H5L8 4 11 16 14 9 16 11H19'],
    WF: ['#ff9f56', 'M10 2C11 6 4 7 4 12A6 6 0 0 0 16 12Q16 8 13 6L12 9Q13 4 10 2ZM8 17Q7 14 11 11Q14 15 12 17'],
    TC: ['#c6acff', 'M16 2C9 2 3 6 4 11C5 16 12 15 12 10M4 18C11 18 17 14 16 9C15 4 8 5 8 10M9.8 10H10.2'],
    FL: ['#76c5ff', 'M2 6Q4 3 7 6T13 6T18 6M2 11Q4 8 7 11T13 11T18 11M2 16Q4 13 7 16T13 16T18 16'],
    DR: ['#f5c465', 'M10 2V4M3 5L5 7M17 5L15 7M6 13A5 5 0 1 1 14 13M2 13H18M3 17H8L10 15L12 17H17'],
    VO: ['#ff8490', 'M2 17L8 8H12L18 17ZM10 2V4M4 3L6 5M16 3L14 5M6 12L9 11L12 13L14 12'],
    TS: ['#6ae2dc', 'M2 16C8 16 6 4 13 4C17 4 18 8 16 10C15 7 11 7 11 10C11 15 17 15 18 15M2 18H18'],
    CN: ['#95e7f4', 'M8 14H5A3 3 0 0 1 5 8A5 5 0 0 1 15 8A3 3 0 0 1 15 14H13M11 9L8 13H12L9 18'],
    place: ['#8bffdb', 'M10 18C6 13 4 11 4 8A6 6 0 0 1 16 8Q16 11 10 18ZM8 8A2 2 0 1 0 12 8A2 2 0 1 0 8 8']
  };
  const colors = { red: '#ff646a', orange: '#ffac4b', yellow: '#ffe471', blue: '#78baff', green: '#6fecae' };
  const paths = Object.create(null);
  function spec(row) {
    return Object.hasOwn(icons, row.type) ? icons[row.type] : icons[row.kind === 'quake' ? 'EQ' : 'place'];
  }
  function symbol(type) {
    const [tint, d] = spec({ type });
    return '<svg class="hazard-glyph" width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="11" fill="#06192b" stroke="' + tint + '"/>' +
      '<path d="' + d + '" transform="translate(4 4) scale(.8)" stroke="' + tint +
      '" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.2"/></svg>';
  }

  function rank(row) {
    // Rank only for resolving visual collisions, never as a calculated alert level.
    if (row.selected) return 100;
    const level = row.level;
    if (level === 'red') return 90;
    if (row.kind === 'quake' && row.mag >= 6) return 80 + Math.min(row.mag, 9);
    if (level === 'orange') return 75;
    if (row.kind === 'quake' && row.mag >= 4.5) return 65 + row.mag;
    if (level === 'yellow') return 60;
    if (row.kind === 'place') return 55;
    if (row.kind === 'quake' && Number.isFinite(row.mag)) return 40 + row.mag;
    return level === 'green' || level === 'blue' ? 35 : 30;
  }

  // Rows are pre-sorted once per data change, not every spin frame.
  function prepare(rows) {
    return rows.filter(row => Number.isFinite(row.lat) && Number.isFinite(row.lon) &&
      Math.abs(row.lat) <= 90 && Math.abs(row.lon) <= 180)
      .sort((a, b) => rank(b) - rank(a) || (b.at || 0) - (a.at || 0));
  }
  function group(rows, spacing) {
    const bins = new Map();
    const groups = [];
    for (const row of rows) {
      const bx = Math.floor(row.x / spacing), by = Math.floor(row.y / spacing);
      let near = null, min = spacing * spacing;
      for (let y = by - 1; y <= by + 1; ++y) {
        for (let x = bx - 1; x <= bx + 1; ++x) {
          const candidates = bins.get(y * 65536 + x);
          if (!candidates) continue;
          for (const item of candidates) {
            const d = (item.x - row.x) ** 2 + (item.y - row.y) ** 2;
            if (d < min) { min = d; near = item; }
          }
        }
      }
      if (near) near.rows.push(row);
      else {
        const key = by * 65536 + bx;
        const item = { x: row.x, y: row.y, rows: [row] };
        groups.push(item);
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(item);
      }
    }
    return groups;
  }
  function closest(groups, x, y, touch) {
    let best = null, limit = (touch ? 24 : 16) ** 2;
    for (const group of groups) {
      const d = (group.x - x) ** 2 + (group.y - y) ** 2;
      if (d <= limit) { best = group; limit = d; }
    }
    if (!best && touch) {
      // A user may tap the geographic point just outside its group's icon.
      best = groups.find(group => group.rows.some(row => (row.x - x) ** 2 + (row.y - y) ** 2 < 64));
    }
    return best;
  }
  function hit(groups, event, canvas) {
    const box = canvas.getBoundingClientRect();
    return closest(groups, event.clientX - box.left, event.clientY - box.top,
      event.pointerType === 'touch' || event.pointerType === 'pen');
  }

  function draw(ctx, groups, compact = false) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + (compact ? 9 : 10) + 'px system-ui,sans-serif';
    ctx.lineCap = ctx.lineJoin = 'round';
    for (let i = groups.length - 1; i >= 0; --i) {
      const { x, y, rows } = groups[i];
      const row = rows[0];
      const [tint, d] = spec(row);
      const color = row.kind === 'quake' ? row.color : colors[row.level];
      const r = (compact ? 8.6 : 10.2) + (row.selected ? 2 : 0);
      const outline = color || '#e4f0fc';
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#061725';
      ctx.fill();
      ctx.lineWidth = 4.4;
      ctx.strokeStyle = '#061725';
      ctx.stroke();
      ctx.lineWidth = color ? 2.2 : 1.3;
      ctx.strokeStyle = outline;
      if (row.overdue) ctx.setLineDash([3.2, 3.2]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (row.selected) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.save();
      const scale = r * .079;
      ctx.scale(scale, scale);
      ctx.translate(-10, -10);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = tint;
      ctx.stroke(paths[d] || (paths[d] = new Path2D(d)));
      ctx.restore();
      if (rows.length > 1) {
        const n = String(rows.length);
        const w = (compact ? 6 : 7) + Math.max(0, n.length - 1) * 2.9;
        ctx.translate(r * .85, -r * .87);
        ctx.beginPath();
        ctx.moveTo(-w + 6, -6);
        ctx.arc(w - 6, 0, 6, -Math.PI / 2, Math.PI / 2);
        ctx.arc(-w + 6, 0, 6, Math.PI / 2, Math.PI * 1.5);
        ctx.closePath();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#061725';
        ctx.stroke();
        ctx.fillStyle = '#e8f9ff';
        ctx.fill();
        ctx.fillStyle = '#061725';
        ctx.fillText(n, 0, .1);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function title(lang) {
    return ({zh:'地图报告', en:'Map reports', es:'Informes del mapa',fr:'Rapports de la carte',it:'Segnalazioni sulla mappa',ja:'地図レポート'})[lang] || 'Map reports';
  }
  function describe(row, lang) {
    const date = row.at && new Date(row.at);
    return [row.source, date && Number.isFinite(+date) ? date.toISOString().slice(0,16).replace('T',' ') + ' UTC' : '',
      row.overdue && root.__modules?.reliability.text('outdated', lang)].filter(Boolean).join(' · ');
  }
  function hover(node, group, lang, width, height) {
    node.hidden = !group;
    if (!group) return;
    const row = group.rows[0];
    const text = [row.label, describe(row, lang),
      group.rows.length > 1 ? title(lang) + ' · ' + group.rows.length : ''].filter(Boolean).join('\n');
    if (node.textContent !== text) node.textContent = text;
    node.style.left = Math.max(6, Math.min(group.x - node.offsetWidth / 2, width - node.offsetWidth - 6)) + 'px';
    const top = group.y - node.offsetHeight - 19;
    node.style.top = Math.max(4, Math.min(top < 4 ? group.y + 20 : top, height - node.offsetHeight - 4)) + 'px';
  }
  function picker(rows, lang, select, closed) {
    if (!rows.length) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'hazard-choices';
    dialog.setAttribute('aria-label', title(lang));
    const head = document.createElement('header');
    const heading = document.createElement('h2');
    heading.textContent = title(lang) + ' · ' + rows.length;
    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', root.NDCore?.T().close || 'Close');
    close.textContent = '×';
    close.onclick = () => dialog.close();
    head.append(heading, close);
    const list = document.createElement('div');
    dialog.append(head);
    const types = new Map();
    for (const row of rows) {
      if (!row.typeLabel) continue;
      const type = types.get(row.type) || { label: row.typeLabel, count: 0 };
      type.count++;
      types.set(row.type, type);
    }
    if (types.size > 1 && root.NDCore) {
      const filter = document.createElement('select');
      filter.setAttribute('aria-label', root.NDCore.web('hazardType'));
      filter.add(new Option(root.NDCore.web('gdacsAllTypes') + ' · ' + rows.length, ''));
      for (const [key, type] of types) filter.add(new Option(type.label + ' · ' + type.count, key));
      filter.onchange = () => {
        for (const choice of list.children) choice.hidden = Boolean(filter.value && choice.dataset.type !== filter.value);
        list.scrollTop = 0;
      };
      dialog.append(filter);
    }
    for (const row of rows) {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.dataset.eventKey = row.key;
      choice.dataset.type = row.type || '';
      choice.innerHTML = symbol(row.type);
      const label = document.createElement('span');
      label.textContent = row.label || row.key;
      const small = document.createElement('small');
      small.textContent = describe(row, lang);
      label.append(small);
      choice.append(label);
      choice.onclick = () => { dialog.close(); select(row); };
      list.append(choice);
    }
    dialog.append(list);
    // A touch can open the dialog on pointerup. Some browsers retarget the
    // following compatibility click to the new row under the finger. Require
    // a fresh pointer press in this dialog, but allow keyboard/AT activation.
    let pressedInside = false;
    dialog.addEventListener('pointerdown', event => {
      pressedInside = true;
      if (event.target === dialog) dialog.close();
    }, true);
    dialog.addEventListener('click', event => {
      if (!pressedInside && event.detail > 0) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
    const leave = () => dialog.close();
    root.addEventListener('hashchange', leave, { once: true });
    dialog.addEventListener('close', () => {
      root.removeEventListener('hashchange', leave);
      dialog.remove();
      closed?.();
    }, { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
  }

  const api = { group, draw, prepare, hit, closest, symbol, title, describe, hover, picker };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NDHazardMarkers = api;
})(typeof window === 'object' ? window : globalThis);
