<script>
  // Selector de stickers (pack + subidos) y GIFs, encima de la caja de escribir.
  import { onMount } from 'svelte';
  import { PACK, loadStickers, uploadSticker, deleteSticker, loadGiphyKey, searchGifs } from '../lib/stickers.js';
  import { humanError } from '../lib/account.js';

  let { me, isAdmin = false, onPick, onClose } = $props();
  let tab = $state('stickers');
  let mine = $state([]);
  let editing = $state(false);
  let busy = $state(false);
  let error = $state('');
  let key = $state(undefined);   // undefined = cargando, null = sin clave
  let q = $state('');
  let gifs = $state([]);
  let searching = $state(false);
  let timer;
  let fileInput;

  onMount(() => { loadStickers().then((s) => (mine = s)).catch((e) => (error = humanError(e))); });

  async function openGifs() {
    tab = 'gifs'; error = '';
    if (key === undefined) key = await loadGiphyKey().catch(() => null);
    if (key && !gifs.length) search();
  }
  async function search() {
    if (!key) return;
    searching = true; error = '';
    try { gifs = await searchGifs(key, q); } catch (e) { error = e.message; }
    searching = false;
  }
  function typed() { clearTimeout(timer); timer = setTimeout(search, 400); }

  async function upload(e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    busy = true; error = '';
    try { mine = [await uploadSticker(file, me), ...mine]; }
    catch (err) { error = /exceeded|too large|size/i.test(err.message) ? 'La imagen pesa demasiado (máx. 1 MB).' : /row-level|policy/i.test(err.message) ? 'Has llegado al máximo de 60 stickers. Borra alguno.' : humanError(err); }
    busy = false;
  }
  async function remove(s) {
    if (!confirm('¿Borrar este sticker para todo el grupo?')) return;
    try { await deleteSticker(s); mine = mine.filter((x) => x.id !== s.id); } catch (e) { error = humanError(e); }
  }
</script>

<div class="picker" role="dialog" aria-label="Stickers y GIFs">
  <div class="top">
    <div class="tabs2" role="tablist">
      <button role="tab" aria-selected={tab === 'stickers'} onclick={() => { tab = 'stickers'; error = ''; }}>Stickers</button>
      <button role="tab" aria-selected={tab === 'gifs'} onclick={openGifs}>GIFs</button>
    </div>
    <button class="x" onclick={onClose} aria-label="Cerrar">✕</button>
  </div>

  {#if error}<p class="error small">{error}</p>{/if}

  <div class="body">
    {#if tab === 'stickers'}
      <div class="sec"><span>Del grupo</span>
        {#if mine.some((s) => s.owner === me || isAdmin)}<button class="link" onclick={() => (editing = !editing)}>{editing ? 'Listo' : 'Borrar'}</button>{/if}
      </div>
      <div class="grid">
        <button class="cell add" disabled={busy} onclick={() => fileInput.click()} aria-label="Subir sticker">{busy ? '…' : '＋'}<small>Subir</small></button>
        {#each mine as s (s.id)}
          <div class="cellwrap">
            <button class="cell" onclick={() => !editing && onPick(s.url)} aria-label="Sticker"><img src={s.url} alt="" loading="lazy" /></button>
            {#if editing && (s.owner === me || isAdmin)}<button class="del" onclick={() => remove(s)} aria-label="Borrar sticker">✕</button>{/if}
          </div>
        {/each}
      </div>
      <input bind:this={fileInput} type="file" accept="image/*" hidden onchange={upload} />
      <div class="sec"><span>Animados</span></div>
      <div class="grid">
        {#each PACK as s (s.url)}
          <button class="cell" onclick={() => onPick(s.url)} aria-label="Sticker animado"><img src={s.thumb} alt="" loading="lazy" /></button>
        {/each}
      </div>
      <p class="credit">Lo que subas lo ve todo el grupo; no subas fotos de nadie sin permiso. Animados: Noto Emoji de Google (CC BY 4.0).</p>
    {:else if key === undefined}
      <p class="muted small">Cargando…</p>
    {:else if !key}
      <p class="muted small">Los GIFs aún no están activados. Un admin tiene que poner la clave de GIPHY en Ajustes.</p>
    {:else}
      <input class="search" bind:value={q} oninput={typed} placeholder="Buscar GIFs…" enterkeyhint="search" />
      <div class="gifs">
        {#each gifs as g (g.id)}
          <button class="gif" onclick={() => onPick(g.url)} aria-label={g.title || 'GIF'}><img src={g.thumb} alt="" loading="lazy" /></button>
        {/each}
        {#if !searching && !gifs.length}<p class="muted small">No hay resultados.</p>{/if}
      </div>
      <p class="credit">Con la tecnología de GIPHY · lo que buscas lo recibe GIPHY.</p>
    {/if}
  </div>
</div>

<style>
  .picker { background: var(--surface); border-top: 1px solid var(--line); display: flex; flex-direction: column; max-height: 46dvh; }
  .top { display: flex; align-items: center; gap: 8px; padding: 8px 12px 6px; }
  .tabs2 { display: flex; gap: 4px; flex: 1; }
  .tabs2 button { height: 34px; padding: 0 14px; border-radius: 17px; border: 1px solid var(--line); background: transparent; color: var(--muted); font-weight: 650; cursor: pointer; }
  .tabs2 button[aria-selected='true'] { background: var(--ink); color: var(--bg); border-color: var(--ink); }
  .x { width: 34px; height: 34px; border-radius: 17px; border: 0; background: var(--line); color: var(--ink); cursor: pointer; }
  .body { overflow-y: auto; padding: 0 12px 10px; }
  .sec { display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 700; color: var(--muted); margin: 8px 0 6px; text-transform: uppercase; letter-spacing: .03em; }
  .link { border: 0; background: none; color: var(--accent); font-weight: 700; cursor: pointer; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 6px; }
  .cellwrap { position: relative; }
  .cell { width: 100%; aspect-ratio: 1; border-radius: 12px; border: 0; background: var(--surface-2); padding: 6px; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .cell img { width: 100%; height: 100%; object-fit: contain; }
  .cell.add { border: 1.5px dashed var(--line); background: transparent; font-size: 22px; color: var(--muted); }
  .cell.add small { font-size: 11px; font-weight: 600; }
  .del { position: absolute; top: -4px; right: -4px; width: 24px; height: 24px; border-radius: 12px; border: 0; background: var(--danger); color: #fff; font-size: 12px; cursor: pointer; }
  .search { width: 100%; height: 42px; border-radius: 21px; border: 1px solid var(--line); background: var(--bg); padding: 0 14px; font-size: 16px; margin: 4px 0 8px; }
  .gifs { columns: 3 100px; column-gap: 6px; }
  .gif { display: block; width: 100%; margin-bottom: 6px; padding: 0; border: 0; border-radius: 10px; overflow: hidden; background: var(--surface-2); cursor: pointer; break-inside: avoid; }
  .gif img { display: block; width: 100%; }
  .credit { font-size: 11px; color: var(--muted); margin: 10px 0 0; }
</style>
