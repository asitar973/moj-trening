/* Načítanie zašifrovaných dát v telefóne. Kľúč ostáva v odkaze a v úložisku tejto appky, na server nejde. */
{
  const K = 'mt_key', get = () => { const h = new URLSearchParams(location.hash.slice(1)).get('k'); try { if (h) localStorage.setItem(K, h); return h || localStorage.getItem(K); } catch { return h; } };
  const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt());
  async function open(f) {
    const k = get(); if (!k) throw Object.assign(Error('Chýba kľúč'), { key: true }); const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw Error('Dáta sa nenačítali'); const b = new Uint8Array(await r.arrayBuffer()); let p;
    try { const c = await crypto.subtle.importKey('raw', b64(k), 'AES-GCM', false, ['decrypt']); p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, c, b.subarray(12)); } catch { throw Object.assign(Error('Kľúč nesedí'), { key: true }); }
    return JSON.parse(await new Response(new Blob([p]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  let S = null; window.CLOUD = {
    async api(p) { if (p === 'data') { const d = await open('d.bin'); d.app = { phone: true, cloud: true, sync: { busy: false } }; S = null; return d; } if (p.startsWith('stream')) { S ||= open('s.bin'); return (await S)[p.split('id=')[1]] || {}; } if (p === 'state') return { busy: false }; throw Error('Toto ide len na Macu'); },
    ask(el, msg) { el.innerHTML = '<div class="pg"><h1></h1><p class="mut">V appke na Macu otvor Nastavenia, iPhone, a skopíruj odkaz. Vlož ho sem.</p><input id="ck" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Odkaz alebo kľúč"><button class="pri" id="cb">Otvoriť</button></div>'; el.querySelector('h1').textContent = msg; el.querySelector('#cb').onclick = () => { const v = el.querySelector('#ck').value.trim(), k = v.match(/k=([\w-]{40,})/)?.[1] || v; try { localStorage.setItem(K, k); } catch {} location.hash = 'k=' + k; location.reload(); }; },
  };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
