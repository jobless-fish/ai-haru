/* 판정 카드 이미지(1080×1350 PNG): 단톡방·SNS에 올리기 좋은 세로 카드 */
const HaruCard = (() => {
  const COL = { legend: '#0f7b4f', steady: '#3d9a6b', surprise: '#e8552d', fan: '#7b4fd6', faded: '#8b8f98', sometimes: '#4f7ab8' };
  const F = 'Pretendard Variable, Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  function wrap(x, text, max) {
    const out = []; let line = '';
    for (const ch of [...text]) { if (x.measureText(line + ch).width > max && line) { out.push(line); line = ch.trim() ? ch : ''; } else line += ch; }
    if (line) out.push(line); return out;
  }
  async function draw(d) {
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); try { await document.fonts.ready; } catch {}
    const col = COL[d.badge] || '#16181d';
    x.fillStyle = '#f6f3ec'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#16181d'; x.font = `800 34px ${F}`; x.fillText('✓ AI 단골 판별기', 72, 110);
    x.fillStyle = '#5d6068'; x.font = `600 32px ${F}`; x.fillText(d.where, 72, 200);
    x.fillStyle = '#16181d'; x.font = `900 84px ${F}`;
    const nm = wrap(x, d.name, W - 144).slice(0, 2); nm.forEach((l, i) => x.fillText(l, 72, 300 + i * 96));
    let y = 300 + nm.length * 96 + 20;
    x.fillStyle = col;
    x.font = `800 44px ${F}`; const bw = x.measureText(d.title).width + 64;
    x.beginPath(); x.roundRect(72, y, bw, 76, 38); x.fill();
    x.fillStyle = '#fff'; x.fillText(d.title, 104, y + 53);
    x.fillStyle = '#16181d'; x.font = `900 120px ${F}`; x.fillText(String(d.rate), W - 72 - x.measureText(String(d.rate)).width, y + 70);
    x.fillStyle = '#5d6068'; x.font = `600 26px ${F}`; x.textAlign = 'right'; x.fillText('/ 100 단골 지수', W - 72, y + 110); x.textAlign = 'left';
    y += 190;
    x.fillStyle = '#16181d'; x.font = `500 34px ${F}`;
    wrap(x, d.desc, W - 144).slice(0, 2).forEach((l, i) => x.fillText(l, 72, y + i * 48)); y += 90;
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(56, y, W - 112, 100 + d.rows.length * 70, 32); x.fill();
    x.fillStyle = '#5d6068'; x.font = `700 26px ${F}`; x.fillText(`AI 6곳의 최근 ${d.weeks}주`, 96, y + 62);
    x.textAlign = 'right'; x.fillText('이번 주', W - 96, y + 62); x.textAlign = 'left';
    d.rows.forEach((r, i) => {
      const yy = y + 126 + i * 70;
      x.fillStyle = '#16181d'; x.font = `700 32px ${F}`; x.fillText(r.ai, 96, yy);
      for (let k = 0; k < d.weeks; k++) { x.fillStyle = k < r.n ? '#16181d' : '#e4dfd3'; x.beginPath(); x.arc(520 + k * 52, yy - 11, 17, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = r.now === 1 ? '#e8552d' : '#5d6068'; x.font = `800 32px ${F}`; x.textAlign = 'right';
      x.fillText(r.now ? `${r.now}위` : '—', W - 96, yy); x.textAlign = 'left';
    });
    x.fillStyle = '#5d6068'; x.font = `600 26px ${F}`;
    x.fillText(`출처: GenRank.com · ${d.week} 주 측정`, 72, H - 52);
    x.textAlign = 'right'; x.fillText('jobless-fish.github.io/ai-haru', W - 72, H - 52);
    return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob')), 'image/png'));
  }
  return { draw };
})();
