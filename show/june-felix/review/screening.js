// All data is embedded so the movie folder travels and plays over file://.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = JSON.parse($('data').textContent);
  const all = [...data.items, ...data.extras];
  if (data.curtain) all.push(data.curtain);
  const collections = {
    story: data.items.filter(m => !m.side),
    sides: data.items.filter(m => m.side),
    curtain: data.curtain ? [data.curtain] : [],
    studio: data.extras,
  };
  const groupOf = m => m === data.curtain ? 'curtain' :
    data.extras.includes(m) ? 'studio' : m.side ? 'sides' : 'story';
  const farewell = () => group === 'curtain';
  const lookup = id => all.find(m => m.id === id);
  const first = lookup('01') || all[0];
  const video = $('film'), stage = $('stage'), list = $('list'), lines = $('lines');
  const seek = $('seek'), volume = $('volume'), query = $('query');
  const tags = {en:'EN', ja:'日本', 'zh-Hans':'中文'};
  const langNames = {en:'English', ja:'日本語', 'zh-Hans':'简体中文'};
  const pad = n => String(n).padStart(2, '0');
  const timestamp = sec => Math.floor(sec / 60) + ':' + pad(Math.floor(sec) % 60);
  const tc = frame => timestamp(frame/30) + ':' + pad(frame % 30);
  const tag = (name, cls, s) => {
    const elem = document.createElement(name);
    if (cls) elem.className = cls;
    if (s !== undefined) elem.textContent = s;
    return elem;
  };
  const glyph = name => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(e.namespaceURI, 'use');
    use.setAttribute('href', '#i-' + name);
    e.setAttribute('class', 'ico');
    e.setAttribute('aria-hidden', 'true');
    e.append(use);
    return e;
  };
  const symbol = (id, name, label) => {
    $(id).replaceChildren(glyph(name));
    if (label) $(id).setAttribute('aria-label', label);
  };
  document.querySelectorAll('[data-icon]').forEach(el => el.append(glyph(el.dataset.icon)));
  const pressed = (id, value) => $(id).setAttribute('aria-pressed', String(value));
  const active = (el, selected) => {
    el.classList.toggle('current', selected);
    if (selected) el.setAttribute('aria-current', 'true');
    else el.removeAttribute('aria-current');
  };
  const paint = el => el.style.setProperty('--done', 100 * +el.value / (+el.max || 1) + '%');
  const norm = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
  function mark(el, s) {
    const q = norm(query.value.trim()), i = q ? norm(s).indexOf(q) : -1;
    if (i === -1) el.textContent = s;
    else el.append(s.slice(0, i), tag('mark', '', s.slice(i, i + q.length)), s.slice(i + q.length));
  }
  function reveal(el, force=false) {
    if (!el || el.parentElement.hidden) return;
    const parent = el.parentElement;
    const top = el.offsetTop, bottom = top + el.offsetHeight;
    if (force || top < parent.scrollTop || bottom > parent.scrollTop + parent.clientHeight)
      parent.scrollTop = (top + bottom - parent.clientHeight) / 2;
  }
  let current, aspect = 'landscape', group = 'story', lineIndex = -1;
  let useUHD = true, playOnLoad = false, scoreOn = false;
  const picture = media => {
    const high = useUHD && media.uhd;
    const base = high ? {...media,...media.uhd} : media;
    if (!farewell() || !scoreOn) return base;
    return {...base,...current.score[aspect][high ? 'uhd' : 'hd']};
  };
  let ready = false, pendingTime = 0, loading = 0, dragging = false, resume = false;
  let lineNodes = [], latest = -1, raf = 0, scrollAfter = 0;
  const playing = () => !video.paused && !video.ended;
  const now = () => ready ? video.currentTime : pendingTime;
  // A film ends on a picture boundary. Its original AAC can finish
  // as early as 3.3 ms into that picture. A mid-frame seek past the
  // last sample can trigger "ended" even when the player is paused.
  const seekTime = t => Math.max(0, Math.min(t,(current.frames - 1)/30 + .001));
  const frameAt = t => Math.max(0, Math.min(current.frames - 1, Math.floor(t * 30 + .00001)));
  const currentIndex = () => collections[group].indexOf(current);
  const currentShot = () => current.media[aspect].board.shots.findIndex(s => frameAt(now()) < s.out);
  const neighbours = () => {
    const at = farewell() ? currentShot() : currentIndex();
    const count = farewell() ? current.media[aspect].board.shots.length : collections[group].length;
    $('prev').disabled = at < 1;
    $('next').disabled = at < 0 || at+1 >= count;
  };
  const ordinal = m => m.label || (
    m.side ? m.number + '  ·  ' + m.parent : 'Scene ' + m.number);
  function showList() {
    const q = norm(query.value.trim());
    const available = collections[group];
    let n = 0, elapsed = 0;
    list.replaceChildren();
    for (const m of available) {
      const result = q && !norm(ordinal(m)+' '+m.title).includes(q);
      const match = result && m.lines.find(l => norm(l.text).includes(q) || norm(l.speaker).includes(q));
      if (result && !match) continue;
      const row = tag('button','row');
      row.dataset.id = m.id;
      active(row, m === current);
      const thumb = tag('span', 'thumb');
      const source = m.media.landscape || m.media.portrait;
      const img = tag('img');
      img.src = source.thumb || source.poster;
      img.alt = '';
      img.loading = 'lazy';
      thumb.append(img, tag('span','length',timestamp(Math.round(m.frames / 30))));
      const meta = tag('span','meta'), title = tag('span','rowtitle');
      const badge = tag('span', 'ordinal', ordinal(m));
      if (m === current) badge.prepend(glyph('play'));
      mark(title, m.title);
      meta.append(badge, title);
      if (match) {
        const found = tag('span','match');
        const offset = Math.max(0, norm(match.text).indexOf(q) - 20);
        mark(found, (offset ? '…' : '') + match.text.slice(offset));
        meta.append(found);
      }
      row.append(thumb, meta);
      row.onclick = () => {
        const time = match ? Math.max(0, match.a - .08) : 0;
        pick(m, time, true);
        if (match) setPanel('dialogue');
      };
      list.append(row);
      elapsed += m.frames;
      ++n;
    }
    if (!n) list.append(tag('p','empty','No matching scenes.'));
    $('summary').textContent = n + (n === 1 ? ' film' : ' films') + '  ·  ' + timestamp(Math.round(elapsed/30));
    if (list.querySelector('.current')) reveal(list.querySelector('.current'));
    else list.scrollTop = 0;
  }
  function showLines() {
    const q = norm(query.value.trim());
    lineIndex = -1;
    scrollAfter = 0;
    lines.replaceChildren();
    lineNodes = current.lines.map(l => {
      if (q && !norm(l.text).includes(q) && !norm(l.speaker).includes(q)) return null;
      const row = tag('button', 'line');
      const stamp = tag('span','stamp', l.speaker);
      stamp.append(tag('span', '', timestamp(l.a)));
      const quote = tag('span','quote');
      mark(quote, l.text);
      row.append(stamp,quote);
      row.onclick = () => { go(farewell() ? l.a + .5/30 : Math.max(0,l.a - .03)); play(); };
      lines.append(row);
      return row;
    });
    if (!lines.childElementCount)
      lines.append(tag('p','empty',farewell() ? 'No matching moments.' :
        current.lines.length ? 'No matching lines in this scene.' : 'This film has no spoken lines.'));
    const count = lineNodes.filter(Boolean).length;
    const noun = farewell() ? ' moment' : ' line';
    $('summary').textContent = count + noun + (count === 1 ? '' : 's') + '  ·  ' + timestamp(Math.round(current.frames/30));
    syncLine(now());
  }
  function syncLine(t) {
    if (lines.hidden) return;
    let index = current.lines.findLastIndex(l => t >= l.a - (farewell() ? .00001 : .04));
    if (index >= 0 && t > current.lines[index].b + .18) index = -1;
    if (index === lineIndex) return;
    if (lineNodes[lineIndex]) active(lineNodes[lineIndex],false);
    const el = lineNodes[lineIndex = index];
    if (el) {
      active(el,true);
      if (performance.now() > scrollAfter) reveal(el);
    }
  }
  for (const event of ['wheel','touchmove'])
    lines.addEventListener(event, () => {scrollAfter = performance.now() + 3800;}, {passive:true});
  const cuts = $('cuts');
  let shotIndex = -1, detail;
  function chooseShot(index) {
    const board = current.media[aspect].board;
    const shot = board?.shots[index];
    if (!shot) return;
    // Centre the seek in the first frame so a browser rounding the media
    // clock to a coarser timebase cannot show the previous shot.
    go((shot.in + .5) / 30);
  }
  function syncShot(frame) {
    if (cuts.hidden) return;
    const board = current.media[aspect].board;
    if (!board) return;
    const offset = farewell() && !data.sendOff ? 0 : board.shots[0].first;
    $('frameNumber').textContent = String(offset + frame);
    const index = board.shots.findIndex(shot => frame < shot.out);
    // A light can change within a single cut. Point to its photograph
    // and the current prop pose even when the shot number stays put.
    const entry = data.galleries[current.id]?.findLast(cue => cue.from <= frame);
    if (entry && entry !== detail) {
      detail = entry;
      if (data.props) {
        $('propRoom').href = data.props.catalogue + '#' + detail.prop;
        $('propRoom').title = detail.title;
      }
      if (data.rooms) $('roomSet').href = data.rooms.catalogue + '#' + detail.room;
      if (data.outside && farewell()) $('locations').href = data.outside + '#' + detail.outside;
    }
    if (index === shotIndex) return;
    if (data.plates) $('plate').href = data.plates + '#' + [current.id,aspect,index+1].join('/');
    if (cuts.children[shotIndex]) active(cuts.children[shotIndex],false);
    const el = cuts.children[shotIndex = index];
    if (el) {
      active(el,true);
      if (performance.now() > scrollAfter) reveal(el);
    }
  }
  function showShots() {
    const {shots,cols,rows,image} = current.media[aspect].board;
    const set = farewell() ? data.sendOff : data.apartment;
    cuts.replaceChildren();
    cuts.classList.toggle('vertical', aspect === 'portrait');
    scrollAfter = 0;
    shotIndex = -1;
    detail = null;
    for (const [i, shot] of shots.entries()) {
      const row = tag('button','row');
      const imageCell = tag('span','thumb');
      const x = (i % cols) * 100 / Math.max(1,cols-1);
      const y = Math.floor(i/cols) * 100 / Math.max(1,rows-1);
      imageCell.style.backgroundImage = 'url("' + image + '")';
      imageCell.style.backgroundSize = (cols*100) + '% ' + (rows*100) + '%';
      imageCell.style.backgroundPosition = x + '% ' + y + '%';
      const title = shot.framing + (shot.lead ? ' · ' + shot.lead : '');
      const text = tag('span','meta');
      text.append(tag('span','ordinal','Shot ' + pad(i+1)),tag('span','rowtitle',title),
                  tag('span','inpoint',tc(shot.in)));
      row.append(imageCell,text);
      row.onclick = () => chooseShot(i);
      row.title = set ? 'Blender frames ' + shot.first + '–' + shot.last :
        'Film frames ' + shot.in + '–' + (shot.out - 1);
      cuts.append(row);
    }
    $('counterLabel').textContent = set ? 'Blender frame' : 'Film frame';
    $('apartment').hidden = $('editGuide').hidden = !set;
    $('plate').hidden = !data.plates;
    $('locations').hidden = !(data.outside && farewell());
    $('roomSet').hidden = !data.rooms;
    if (data.rooms) $('roomSet').href = data.rooms.catalogue;
    $('propRoom').hidden = !data.props;
    if (data.props) $('propRoom').href = data.props.catalogue;
    if (set) {
      $('apartment').href = set.file;
      $('setName').textContent = set.file.split('/').pop();
      $('apartment').title = (farewell() ? 'Curtain call' : 'All 36 films') +
        ' · ' + (set.bytes / 1e6).toFixed() + ' MB';
      $('editGuide').href = set.guide;
    }
    $('summary').textContent = shots.length + (shots.length === 1 ? ' shot' : ' shots') +
      '  ·  ' + timestamp(Math.round(current.frames / 30));
    syncShot(frameAt(now()));
  }
  for (const event of ['wheel','touchmove'])
    cuts.addEventListener(event, () => {scrollAfter = performance.now() + 3800;}, {passive:true});
  function setPanel(id) {
    if (id === 'shots' && !current.media[aspect].board) id = 'listing';
    if (id === 'listing' && farewell()) id = 'dialogue';
    if (id === 'shots' && !$('search').hidden) search(false);
    cuts.hidden = $('edit').hidden = id !== 'shots';
    pressed('shots',!cuts.hidden);
    const show = id === 'listing';
    lines.hidden = id !== 'dialogue';
    list.hidden = !show;
    pressed('listing',show);
    pressed('dialogue',!lines.hidden);
    query.placeholder = farewell() ? 'Search moments' : show ? 'Search titles and dialogue' : 'Search lines in this scene';
    query.setAttribute('aria-label',query.placeholder);
    show ? showList() : !cuts.hidden ? showShots() : showLines();
  }
  function search(open) {
    if (open && !cuts.hidden) setPanel('listing');
    $('search').hidden = !open;
    $('filter').classList.toggle('active',open);
    $('filter').setAttribute('aria-expanded',String(open));
    if (open) { query.focus(); query.select(); }
    else {
      query.value = '';
      setPanel(lines.hidden ? 'listing' : 'dialogue');
    }
  }
  $('listing').onclick = () => setPanel('listing');
  $('dialogue').onclick = () => setPanel('dialogue');
  $('shots').onclick = () => setPanel('shots');
  $('filter').onclick = () => search($('search').hidden);
  $('clear').onclick = () => search(false);
  query.oninput = () => setPanel(lines.hidden ? 'listing' : 'dialogue');
  query.onkeydown = e => {
    if (e.key === 'Escape') {e.preventDefault();search(false);$('filter').focus();}
    if (e.key === 'Enter') (lines.hidden ? list : lines).querySelector('button')?.click();
  };
  for (const [id, collection] of Object.entries(collections)) {
    $(id).hidden = !collection.length;
    $(id).onclick = () => {
      if (!$('search').hidden) search(false);
      setPanel('listing');
      if (group !== id) pick(collection[0],0,playing());
    };
  }
  $('brand').href = '#' + first.id;
  $('brand').onclick = e => {
    e.preventDefault(); search(false); setPanel('listing'); pick(first,0,playing());
  };
  $('playall').onclick = () => {
    if (!farewell()) $('auto').checked = true;
    video.loop = false;
    pressed('loop',false);
    search(false);
    pick(collections[group][0],0,true);
  };
  function move(step, autoplay) {
    if (farewell()) { chooseShot(currentShot() + step); return; }
    const m = collections[group][currentIndex() + step];
    if (m) pick(m,0,autoplay);
  }
  $('prev').onclick = () => move(-1,playing());
  $('next').onclick = () => move(1,playing());

  function captions() {
    const lang = $('language').value;
    const cues = current.cues?.[lang] || [];
    $('captionChoice').classList.toggle('enabled',!!cues.length);
    $('capText').textContent = tags[lang] || '';
    $('language').disabled = !current.cues?.en?.length;
    $('captionChoice').hidden = $('language').disabled;
    // An empty <track src> schedules a fetch error that can wipe
    // manually inserted cues. Keep in-memory tracks on the video and
    // repopulate them for each scene, including over file://.
    for (const t of Array.from(video.textTracks)) {
      t.mode = 'hidden';
      for (const c of Array.from(t.cues || [])) t.removeCue(c);
      t.mode = 'disabled';
    }
    if (!cues.length) return;
    const track = Array.from(video.textTracks).find(t => t.language === lang)
      || video.addTextTrack('subtitles',langNames[lang],lang);
    track.mode = 'hidden';
    for (const [a,b,line] of cues) {
      const safe = line.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
      track.addCue(new VTTCue(a,b,safe));
    }
    track.mode = 'showing';
  }
  $('language').onchange = captions;
  $('rate').onchange = () => {
    video.defaultPlaybackRate = video.playbackRate = Number($('rate').value);
    $('rateText').textContent = $('rate').selectedOptions[0].textContent;
  };
  function rateLabel() {
    video.playbackRate = Number($('rate').value);
  }
  // A question opened from a scene plays once, then returns to that scene.
  // Opening it in the Side questions collection keeps the normal play order.
  let visit = null;
  function returnToScene() {
    const {parent, frame, run} = visit;
    pick(parent, (frame + .5) / 30, run);
    if (!run) replaceHash(address(frame));
  }
  function related(context, m) {
    const question = collections.sides.find(q => q.id.split('~')[0] === m.id);
    const target = m.side ? lookup(m.id.split('~')[0]) : question;
    if (!target) return;
    const row = tag('div', 'question');
    const link = tag('button');
    link.id = 'related';
    const label = question ? 'Side question' : visit ? 'Return to' : 'From scene';
    link.append(glyph(question ? 'play' : 'back'), tag('span','',target.title));
    const time = visit ? tc(visit.frame) : timestamp(target.frames/30);
    link.append(tag('span','stamp',time));
    link.onclick = () => {
      if (visit) returnToScene();
      else {
        const resumeAt = question ? {parent:m,frame:frameAt(now()),run:playing()} : null;
        pick(target,0,true,aspect,resumeAt);
      }
      stage.scrollIntoView({block:'nearest'});
    };
    row.append(tag('span','edition',label),link);
    context.append(row);
  }
  function info() {
    const m = current, src = picture(m.media[aspect]);
    $('uhd').hidden = !src.uhd;
    $('uhd').title = useUHD ? 'Switch to HD' : 'Switch to 4K';
    pressed('uhd',!!src.uhd && useUHD);
    $('saveText').textContent = src.uhd && useUHD ? 'Save 4K' : 'Save film';
    document.title = m.title + '  ·  June & Felix';
    document.body.dataset.id = m.id;
    replaceHash('#' + m.id);
    video.setAttribute('aria-label',m.title);
    $('title').textContent = m.title;
    $('number').textContent = farewell() && scoreOn ? 'With score' : ordinal(m);
    $('score').hidden = !m.score;
    $('score').title = scoreOn ? 'Return to the silent print' : 'Hear the original finale cue';
    pressed('score',scoreOn);
    $('clock').replaceChildren();
    $('clock').hidden = !m.clock;
    if (m.clock) $('clock').append(glyph('clock'),m.clock);
    for (const id of Object.keys(collections)) pressed(id,id === group);
    for (const id of ['landscape','portrait']) {
      pressed(id,id === aspect);
      $(id).disabled = !m.media[id];
    }
    stage.classList.toggle('tall',aspect === 'portrait');
    $('file').href = src.file;
    $('file').title = src.width + ' × ' + src.height + '  ·  ' + (src.bytes / 1e6).toFixed(1) + ' MB';
    const silent = (farewell() && !scoreOn) || group === 'studio';
    $('volumeBox').hidden = $('mute').hidden = silent;
    $('autoLabel').hidden = $('listing').hidden = farewell();
    $('dialogue').textContent = farewell() ? 'Moments' : 'Dialogue';
    $('dialogue').hidden = group === 'studio';
    $('filter').setAttribute('aria-label',farewell() ? 'Search moments' : 'Search titles and dialogue');
    $('playText').textContent = farewell() ? 'Play film' : 'Play all';
    $('playall').title = farewell() ? 'Play from the beginning' : 'Play this collection from the beginning';
    for (const id of ['prev','next']) {
      $(id).title = (id === 'prev' ? 'Previous' : 'Next') + (farewell() ? ' shot' : ' film');
      $(id).setAttribute('aria-label',$(id).title);
    }
    const reels = data.reels.filter(r => r.aspect === aspect && r.side === m.side);
    const reel = !farewell() && !silent && (reels.find(r => r.uhd === !!(src.uhd && useUHD)) || reels[0]);
    $('reel').hidden = !reel;
    if (reel) {
      const size = reel.uhd ? '4K' : 'HD';
      $('reel').href = reel.file;
      $('reelText').textContent = size + ' reel';
      $('reel').title = (m.side ? 'Save all side questions' : 'Save all interludes') +
        ' · ' + size + ' · ' + (reel.bytes/1e9).toFixed(2) + ' GB';
    } else $('reel').removeAttribute('href');
    const context = $('context');
    context.replaceChildren();
    if (group === 'story' || group === 'sides') related(context,m);
    if (m.description) context.append(tag('p','',m.description));
    const resources = new Map();
    for (const item of [...(m.downloads || []), ...(src.stills || [])]) {
      const edition = item.edition || '4K stills';
      let panel = resources.get(edition);
      if (!panel) {
        panel = tag('div','resources','');
        panel.setAttribute('role','group');
        panel.setAttribute('aria-label',edition);
        panel.append(tag('span','edition',edition));
        resources.set(edition,panel);
        context.append(panel);
      }
      const label = item.label || tc(item.frame);
      const link = tag('a','',label);
      link.setAttribute('aria-label',m.title + ' · ' + edition + ' · ' + label);
      link.prepend(glyph('save'));
      link.href = item.file;
      link.title = edition + ' · ' + label + (item.bytes >= 1e5 ? ' · ' + (item.bytes/1e6).toFixed(1)+' MB' : '');
      link.download = '';
      if (!item.thumb) {
        panel.append(link);
        continue;
      }
      const still = tag('figure','still');
      const preview = tag('button','mark');
      preview.title = 'Pause on ' + label;
      preview.setAttribute('aria-label',m.title + ' · ' + preview.title);
      const image = tag('img');
      image.alt = '';
      image.src = item.thumb;
      image.width = item.width > item.height ? 128 : 72;
      image.height = item.width > item.height ? 72 : 128;
      preview.append(image);
      preview.onclick = () => {
        playOnLoad = false;
        video.pause();
        go((item.frame + .5) / 30);
        stage.scrollIntoView({block:'nearest'});
      };
      link.title = 'Save ' + link.title;
      link.setAttribute('aria-label','Save 4K still at ' + label);
      still.append(preview,link);
      panel.classList.add('stills');
      panel.append(still);
    }
    context.hidden = !context.childElementCount;
    neighbours();
  }
  function resetLabel() {
    latest = -1;
    seek.max = current.frames - 1;
    update();
  }
  function pick(m,t=0,run=false,format=aspect,returnPoint=null) {
    if (!m) return;
    visit = returnPoint;
    const n = ++loading;
    const swap = current === m;
    const leavingCurtain = farewell() && groupOf(m) !== 'curtain';
    const wasFocused = list.contains(document.activeElement);
    current = m; group = groupOf(m);
    if (!m.score) scoreOn = false;
    aspect = m.media[format] ? format : m.media.landscape ? 'landscape' : 'portrait';
    const src = picture(m.media[aspect]);
    playOnLoad = run;
    ready = false; dragging = false; resume = false;
    pendingTime = seekTime(t);
    video.pause();
    $('problem').hidden = true;
    $('start').hidden = run || t > 0;
    video.poster = src.poster;
    video.src = src.file;
    info();
    $('shots').hidden = !src.board;
    if (farewell() && !swap) setPanel('shots');
    else if (leavingCurtain || (group === 'studio' && !lines.hidden)) setPanel('listing');
    else if (!cuts.hidden) setPanel(src.board ? 'shots' : 'listing');
    else if (!swap) {
      if (lines.hidden) {
        showList();
        if (wasFocused) list.querySelector('.current')?.focus({preventScroll:true});
      } else { lines.scrollTop = 0; showLines(); }
    }
    resetLabel();
    video.onloadedmetadata = () => {
      if (loading !== n) return;
      rateLabel();
      if (pendingTime > 0) video.currentTime = pendingTime;
      captions();
      ready = true;
      update();
    };
    video.load();
    if (run) play();
  }
  // These links are local to this screening folder. Keep a frame as an
  // integer so it can be reopened without rounding to an adjacent picture.
  function address(frame) {
    const size = useUHD && current.media[aspect].uhd ? '4k' : 'hd';
    return '#' + [current.id,aspect,size,frame].join('/') + (scoreOn ? '/score' : '');
  }
  function replaceHash(hash) {
    if (location.hash === hash) return;
    try {history.replaceState(null,'',hash);} catch { /* sandboxed preview */ }
  }
  function openAddress() {
    const parts = location.hash.slice(1).split('/');
    const [id,format,size,value] = parts, m = lookup(id);
    if (!m) return false;
    if (parts.length === 1) {
      if (m !== current) pick(m,0,playing());
      return true;
    }
    const sound = parts.length === 5 && parts[4] === 'score' && id === '20';
    if ((!sound && parts.length !== 4) || !['portrait','landscape'].includes(format) ||
        !['hd','4k'].includes(size) || !/^\d{1,7}$/.test(value) || Number(value) >= m.frames)
      return false;
    const frame = Number(value), t = (frame+.5)/30;
    const scored = sound && !!m.score;
    const same = m === current && aspect === format && useUHD === (size === '4k') && scored === scoreOn;
    scoreOn = scored;
    useUHD = size === '4k';
    if (same) {
      playOnLoad = false;
      video.pause();
      go(t);
    } else pick(m,t,false,format);
    replaceHash(address(frame));
    return true;
  }
  function bookmark() {
    const frame = frameAt(now());
    playOnLoad = false;
    video.pause();
    go((frame+.5)/30);
    replaceHash(address(frame));
    update();
  }
  $('time').onclick = e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    bookmark();
  };
  window.onhashchange = openAddress;
  function reframe(format) {
    if (format !== aspect && current.media[format]) pick(current, now(), ready ? playing() : playOnLoad, format, visit);
  }
  $('landscape').onclick = () => reframe('landscape');
  $('portrait').onclick = () => reframe('portrait');
  function update() {
    const t = now(), frame = frameAt(t);
    if (latest !== frame) {
      latest = frame;
      if (!dragging) {seek.value = frame;paint(seek);}
      $('time').replaceChildren(tc(frame),tag('span','',' / ' + tc(current.frames)));
      $('time').setAttribute('href',address(frame));
      seek.setAttribute('aria-valuetext',tc(frame));
      if (farewell()) neighbours();
      syncLine(t);
      syncShot(frame);
    }
    $('time').classList.toggle('pinned',!playing() && location.hash === address(frame));
  }
  function draw() {
    raf = 0;
    update();
    if (playing()) raf = requestAnimationFrame(draw);
  }
  function refresh() {
    const run = playing();
    symbol('play', run ? 'pause' : 'play', run ? 'Pause' : 'Play');
    if (run || now() > 0 || video.error) $('start').hidden = true;
    if (raf) cancelAnimationFrame(raf);
    draw(); wake();
  }
  function play() {
    const n = loading;
    $('start').hidden = true;
    video.play().catch(error => {
      if (n !== loading || error.name === 'AbortError' || video.error) return;
      $('start').hidden = false;
    });
  }
  const toggle = () => playing() ? video.pause() : play();
  $('start').onclick = $('play').onclick = video.onclick = toggle;
  let pausedSeek = false;
  video.onseeking = () => { pausedSeek = video.paused; };
  video.onplay = () => { pausedSeek = false; refresh(); };
  video.onpause = refresh;
  video.onseeked = video.ontimeupdate = update;
  video.onended = () => {
    if (video.loop || dragging || pausedSeek || !video.ended) return;
    if (visit) returnToScene();
    else if (!farewell() && $('auto').checked) move(1,true);
  };
  $('score').onclick = () => {
    if (!current.score) return;
    scoreOn = !scoreOn;
    pick(current,now(),ready ? playing() : playOnLoad,aspect,visit);
  };
  $('uhd').onclick = () => {
    if (!current.media[aspect].uhd) return;
    useUHD = !useUHD;
    pick(current,now(),ready ? playing() : playOnLoad,aspect,visit);
  };
  video.onerror = () => {
    if (!video.error) return;
    if (scoreOn) {
      scoreOn = false;
      pick(current,now(),false);
      $('problem').textContent = 'The scored preview could not open. The silent print is ready.';
      $('problem').hidden = false;
      return;
    }
    if (useUHD && current.media[aspect].uhd) {
      useUHD = false;
      pick(current,now(),ready ? playing() : playOnLoad,aspect,visit);
      return;
    }
    $('problem').textContent = 'Cannot open ' + current.media[aspect].file + '. Keep the video folders beside this page.';
    $('problem').hidden = false;
    $('start').hidden = true;
  };
  $('loop').onclick = () => {
    video.loop = !video.loop;
    pressed('loop',video.loop);
  };
  function go(t) {
    $('start').hidden = true;
    pendingTime = seekTime(t);
    if (ready) video.currentTime = pendingTime;
    update();
  }
  function step(n) {
    video.pause();
    const frame = Math.max(0,Math.min(current.frames - 1,frameAt(now())+n));
    go((frame+.5)/30);
  }
  $('rewind').onclick = () => step(-1);
  $('forward').onclick = () => step(1);
  seek.onpointerdown = () => {
    resume = playing();
    dragging = true;
    video.pause();
  };
  function endSeek() {
    if (!dragging) return;
    dragging = false;
    if (resume) play();
    resume = false;
    update();
  }
  window.addEventListener('pointerup',endSeek);
  window.addEventListener('pointercancel',endSeek);
  seek.oninput = () => {paint(seek);go((Number(seek.value)+.5)/30);};
  seek.onpointermove = e => {
    const a = seek.getBoundingClientRect();
    const x = Math.max(0,Math.min(a.width,e.clientX - a.left));
    const t = $('scrub');
    t.textContent = tc(Math.round((current.frames - 1) * x / a.width));
    t.style.left = Math.max(40,Math.min(a.width-40,x))+'px';
    t.hidden = false;
  };
  seek.onpointerleave = () => {$('scrub').hidden = true;};
  $('mute').onclick = () => {
    if (!video.volume) {video.volume = .8;video.muted = false;}
    else video.muted = !video.muted;
  };
  volume.oninput = () => {video.volume = +volume.value;video.muted = false;};
  video.onvolumechange = () => {
    volume.value = video.muted ? 0 : video.volume;
    paint(volume);
    symbol('mute', +volume.value ? 'volume' : 'quiet', +volume.value ? 'Mute' : 'Unmute');
  };

  const isFull = () => document.fullscreenElement === stage || stage.classList.contains('full');
  const setFull = () => {
    symbol('full',isFull() ? 'reduce' : 'expand',isFull() ? 'Exit full screen' : 'Full screen');
    wake();
  };
  $('full').onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (stage.classList.contains('full')) stage.classList.remove('full');
    else if (stage.requestFullscreen) {
      try { await stage.requestFullscreen(); }
      catch { stage.classList.add('full'); }
    } else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    else stage.classList.add('full');
    setFull();
  };
  video.ondblclick = () => $('full').click();
  document.addEventListener('fullscreenchange',setFull);
  let timer;
  function wake() {
    clearTimeout(timer);
    stage.classList.remove('resting');
    if (playing() && isFull()) timer = setTimeout(() => {
      if (!dragging && !$('deck').matches(':hover') && !$('deck').querySelector(':focus-visible'))
        stage.classList.add('resting');
    },2400);
  }
  for (const event of ['pointermove','pointerdown','focusin']) stage.addEventListener(event,wake);
  $('keys').onclick = () => $('help').showModal();
  window.onkeydown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey || $('help').open ||
        e.target.matches('select, input[type=search], textarea, [contenteditable=true]')) return;
    if ((e.target.matches('input, button') && e.key === ' ' && e.target.matches(':focus-visible')) ||
        (e.target.matches('input[type=range]') && e.key.startsWith('Arrow'))) return;
    const k = e.key.toLowerCase();
    if (e.repeat && !['.',',','arrowleft','arrowright'].includes(k)) return;
    switch(k) {
      case ' ': toggle(); break;
      case ',': step(-1); break;
      case '.': step(1); break;
      case 'arrowleft': go(now()-5); break;
      case 'arrowright': go(now()+5); break;
      case 'b': bookmark(); break;
      case 'p': reframe(aspect === 'portrait' ? 'landscape' : 'portrait'); break;
      case 'c': {
        const s = $('language');
        if (s.disabled) break;
        s.selectedIndex = (s.selectedIndex+1) % s.options.length;
        captions(); break;
      }
      case '[': move(-1,playing()); break;
      case ']': move(1,playing()); break;
      case 'f': $('full').click(); break;
      case 'm': if (!$('mute').hidden) $('mute').click(); break;
      case 'l': $('loop').click(); break;
      case '/': if (!isFull()) search(true); break;
      case '?': $('keys').click(); break;
      case 'escape':
        if (stage.classList.contains('full')) $('full').click();
        else if (!$('search').hidden) search(false);
        break;
      default: return;
    }
    e.preventDefault();
    wake();
  };
  if (!openAddress()) pick(first);
})();
