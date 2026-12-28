<script>
  // Pantalla de un juego: tu resultado con medalla, ranking de hoy, chat y tus estadísticas.
  import { onMount } from 'svelte';
  import { loadGameHistory, rank, loadGameBoard } from '../lib/results.js';
  import { standings } from '../lib/standings.js';
  import { madridToday } from '../lib/day.js';
  import { catStyle } from '../lib/categories.js';
  import { famStyleFor } from '../lib/palette.js';
  import { humanError } from '../lib/account.js';
  import GameArt from './GameArt.svelte';
  import Chat from './Chat.svelte';
  import CorrectSheet from './CorrectSheet.svelte';
  import DiceIcon from './DiceIcon.svelte';
  import GameDetails from './GameDetails.svelte';

  let { game, me, isAdmin = false, isGotd = false, mine = null, next = null, onBack, onPlay, onRecord, onPlayNext = null } = $props();
  let history = $state([]);
  let error = $state('');
  let loaded = $state(false);
  let chatOpen = $state(false);
  let board = $state([]);          // ranking de hoy antes de jugar (sin puntuaciones)
  let correcting = $state(null);   // resultado que un admin está corrigiendo

  const today = madridToday();
  const todayRows = $derived(rank(history.filter((r) => r.day === today), game.better));
  const myToday = $derived(todayRows.find((r) => r.user_id === me));
  const past = $derived(history.filter((r) => r.day < today));
  const myPast = $derived(history.filter((r) => r.user_id === me && r.value != null && !r.failed));
  const myWins = $derived(standings(history, () => game.better).find((t) => t.user_id === me)?.wins ?? 0);
  const avg = $derived(myPast.length ? myPast.reduce((s, r) => s + Number(r.value), 0) / myPast.length : null);
  // Días anteriores: cada día con su ranking completo (los más recientes primero).
  const pastDays = $derived.by(() => {
    const byDay = new Map();
    for (const r of past) { if (!byDay.has(r.day)) byDay.set(r.day, []); byDay.get(r.day).push(r); }
    return [...byDay].sort((a, b) => b[0].localeCompare(a[0])).map(([day, list]) => {
      const rows = rank(list, game.better);
      return { day, rows, winners: rows.filter((r) => r.pos === 1), meRow: rows.find((r) => r.user_id === me) };
    });
  });
  let showAll = $state(false);
  const shownDays = $derived(showAll ? pastDays : pastDays.slice(0, 5));
  const dayName = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  const fmt = (n) => (n == null ? '—' : String(Math.round(n * 100) / 100).replace('.', ','));

  async function reload() {
    try { [history, board] = await Promise.all([loadGameHistory(game.id), mine ? [] : loadGameBoard(game.id).catch(() => [])]); } catch (e) { error = humanError(e); }
    loaded = true;
  }
  onMount(reload);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && !chatOpen && onBack()} />

<div class="screen fade-in fam" role="dialog" aria-modal="true" aria-label={game.name} style="{catStyle(game.category)};{famStyleFor(game.id)}">
  <header>
    <GameArt {game} height={176} />
    <div class="shade"></div>
    <button class="back" onclick={onBack} aria-label="Volver a Hoy">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"></path></svg>
    </button>
    <div class="title">
      <span class="badge" aria-hidden="true">{game.emoji}</span>
      <div>
        <h1>{game.name}</h1>
        <span class="sub">{#if isGotd}<span class="gotdtag"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor"/></svg> Juego del día · ×2</span>{/if}{game.category} · gana el {game.better === 'low' ? 'más bajo' : 'más alto'}</span>
      </div>
    </div>
  </header>

  <main>
    {#if error}<p class="error">{error}</p>{/if}

    {#if mine}
      <div class="you">
        <div class="grow">
          <span class="lbl">Tu resultado</span>
          <span class="num big">{mine.display}</span>
          <span class="small" class:ok={mine.source === 'share'}>{mine.source === 'share' ? 'Verificado con el texto de Compartir' : 'Apuntado a mano'}</span>
        </div>
        {#if myToday?.pos}
          <div class="bigmedal medal p{myToday.pos}" aria-label="Puesto {myToday.pos} de {todayRows.length}"><span class="num">{myToday.pos}º</span><span>/{todayRows.length}</span></div>
        {/if}
      </div>

      {#if next}
        <button class="nextcard fam" style={famStyleFor(next.id)} onclick={() => onPlayNext?.(next)} aria-label="Siguiente juego: jugar a {next.name}">
          <span class="nthumb"><GameArt game={next} height={56} rounded /></span>
          <span class="ntext"><span class="nlabel">Siguiente juego</span><span class="nname">{next.name}</span><span class="ncat">{next.category}</span></span>
          <span class="nplay"><DiceIcon size={30} /></span>
        </button>
      {:else}
        <div class="alldone">🎉 Has terminado todos los juegos de hoy</div>
      {/if}
      <button class="btn quiet block" onclick={onPlay}><DiceIcon size={22} />Volver a jugar <span class="keep">(tu resultado no cambia)</span></button>
      <button class="btn block chat" onclick={() => (chatOpen = true)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path></svg>
        Chat de {game.name}
      </button>

      <div class="head"><h2>Ranking de hoy</h2><span class="small muted">{todayRows.length} {todayRows.length === 1 ? 'ha jugado' : 'han jugado'}</span></div>
      <ol class="group">
        {#each todayRows as r (r.id)}
          <li class="row" class:me={r.user_id === me}>
            <span class="medal {r.pos ? 'p' + r.pos : ''}">{r.pos ?? '—'}</span>
            <span class="grow"><span class="name">{r.profiles?.username}{r.user_id === me ? ' (tú)' : ''}</span><span class="small muted" class:fixed={r.corrected_by}>{r.corrected_by ? 'corregido por admin' : r.source === 'share' ? 'verificado' : 'manual'}</span></span>
            <span class="num res">{r.display}</span>
            {#if isAdmin}<button class="fix" onclick={() => (correcting = r)} aria-label="Corregir el resultado de {r.profiles?.username}">Corregir</button>{/if}
          </li>
        {/each}
      </ol>
    {:else}
      <div class="you">
        <div class="grow">
          <span class="lbl">Hoy</span>
          <span class="small">Aún no lo has jugado. Al apuntar tu resultado verás las puntuaciones de todos y el chat de {game.name}.</span>
        </div>
      </div>
      <div class="actions">
        <button class="btn primary" onclick={onPlay}><DiceIcon size={24} />Jugar</button>
        <button class="btn quiet" onclick={onRecord}>Apuntar resultado</button>
      </div>

      <div class="head"><h2>Ranking de hoy</h2><span class="small muted">{board.length} {board.length === 1 ? 'ha jugado' : 'han jugado'}</span></div>
      {#if board.length}
        <ol class="group">
          {#each board as r (r.id)}
            <li class="row">
              <span class="medal {r.pos && r.pos <= 3 ? 'p' + r.pos : ''}">{r.pos ?? '—'}</span>
              <span class="grow"><span class="name">{r.username}</span><span class="small muted">{r.corrected ? 'corregido por admin' : r.source === 'share' ? 'verificado' : 'manual'}</span></span>
              <span class="locked" title="Juega para ver su puntuación">🔒</span>
            </li>
          {/each}
        </ol>
        <p class="small muted">Las puntuaciones se desbloquean al apuntar la tuya, para que nadie sepa qué número tiene que batir.</p>
      {:else}
        <p class="small muted">Aún no ha jugado nadie hoy. ¡Sé el primero!</p>
      {/if}
    {/if}

    {#if mine && (game.id === 'perceptle' || game.id === 'size-it-up')}<GameDetails {game} rows={todayRows} {me} mine={myToday ?? mine} />{/if}

    {#if loaded && pastDays.length}
      <div class="head"><h2>Días anteriores</h2><span class="small muted">{pastDays.length} {pastDays.length === 1 ? 'día' : 'días'}</span></div>
      <div class="pdays">
        {#each shownDays as d (d.day)}
          <details class="pday">
            <summary>
              <span class="pdate">{dayName(d.day)}</span>
              <span class="pwin">{#if d.winners.length}<span class="medal p1 mini">1</span> {d.winners.map((w) => w.profiles?.username).join(', ')} · <b>{d.winners[0].display}</b>{:else}<span class="muted">Sin ganador</span>{/if}</span>
              <span class="pme">{#if d.meRow}Tú: <b>{d.meRow.display}</b>{d.meRow.pos ? ` · ${d.meRow.pos}º` : ''}{:else}<span class="muted">No jugaste</span>{/if}</span>
            </summary>
            <ol>
              {#each d.rows as r (r.id)}
                <li class:me={r.user_id === me}>
                  <span class="medal mini {r.pos && r.pos <= 3 ? 'p' + r.pos : ''}">{r.pos ?? '—'}</span>
                  <span class="grow">{r.profiles?.username}{r.user_id === me ? ' (tú)' : ''}{#if r.corrected_by}<small class="muted"> · corregido</small>{/if}</span>
                  <b>{r.display}</b>
                  {#if isAdmin}<button class="pfix" onclick={() => (correcting = r)} aria-label="Corregir el resultado de {r.profiles?.username} del {dayName(d.day)}" title="Corregir"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"></path><path d="M14 6l4 4"></path></svg></button>{/if}
                </li>
              {/each}
            </ol>
          </details>
        {/each}
      </div>
      {#if pastDays.length > 5}<button class="btn quiet block" onclick={() => (showAll = !showAll)}>{showAll ? 'Ver menos' : `Ver todos (${pastDays.length} días)`}</button>{/if}
    {/if}

    {#if loaded}
      <h2>Tú en {game.name}</h2>
      <div class="stats3">
        <div class="stat"><span class="k">Partidas</span><span class="v">{history.filter((r) => r.user_id === me).length}</span></div>
        <div class="stat"><span class="k">Media</span><span class="v">{fmt(avg)}</span></div>
        <div class="stat"><span class="k">Victorias</span><span class="v">{myWins}</span></div>
      </div>
      {#if !past.length}<p class="small muted">Las estadísticas crecerán día a día.</p>{/if}
    {/if}
  </main>
</div>

{#if correcting}<CorrectSheet {game} row={correcting} onClose={() => (correcting = null)} onDone={() => { correcting = null; reload(); }} />{/if}
{#if chatOpen}<Chat channel={game.id} title={`Chat de ${game.name}`} {me} {game} onBack={() => (chatOpen = false)} />{/if}

<style>
  .pdays { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; }
  .pday { background: var(--surface); border-radius: 14px; overflow: hidden; }
  .pday summary { display: grid; grid-template-columns: 74px minmax(0, 1fr) auto; gap: 8px; align-items: center; padding: 11px 12px; cursor: pointer; list-style: none; font-size: 14px; }
  .pday summary::-webkit-details-marker { display: none; }
  .pdate { color: var(--muted); font-size: 13px; text-transform: capitalize; }
  .pwin { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pme { font-size: 13px; white-space: nowrap; }
  .pday ol { list-style: none; margin: 0; padding: 0 12px 8px; }
  .pday li { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-top: 1px solid var(--line); font-size: 14px; }
  .pday li.me { font-weight: 650; }
  .pday li .grow { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .medal.mini { width: 22px; height: 22px; font-size: 12px; display: inline-flex; align-items: center; justify-content: center; vertical-align: middle; }
  .pfix { width: 28px; height: 28px; flex: none; border: 1px solid var(--line); background: transparent; color: var(--accent); border-radius: 8px; display: flex; align-items: center; justify-content: center; cursor: pointer; }
  .screen { position: fixed; inset: 0; z-index: 25; background: var(--bg); overflow-y: auto; }
  header { position: relative; max-width: 560px; margin: 0 auto; }
  @media (min-width: 600px) { header { margin-top: 16px; border-radius: 20px; overflow: hidden; } }
  .shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,.3), rgba(0,0,0,0) 35%, rgba(0,0,0,.72)); }
  .back { position: absolute; top: calc(12px + env(safe-area-inset-top, 0px)); left: 14px; width: 44px; height: 44px; border-radius: 22px; border: 0; background: rgba(0,0,0,.35); color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; }
  .title { position: absolute; left: 16px; right: 16px; bottom: -30px; display: flex; align-items: flex-end; gap: 12px; }
  .title h1 { color: #fff; font-size: 30px; margin: 0; text-shadow: 0 1px 8px rgba(0,0,0,.35); }
  .sub { display: block; color: rgba(255,255,255,.92); font-size: 13px; font-weight: 600; padding-bottom: 36px; text-shadow: 0 1px 6px rgba(0,0,0,.4); }
  .gotdtag { display: inline-flex; align-items: center; gap: 4px; margin-right: 8px; padding: 2px 8px; border-radius: 8px; background: #F2C744; color: #3A2A00; font-size: 12px; font-weight: 800; text-shadow: none; }
  .badge { width: 64px; height: 64px; flex: none; border-radius: 20px; background: var(--surface); border: 3px solid var(--bg); display: flex; align-items: center; justify-content: center; font-size: 32px; }
  main { max-width: 560px; margin: 0 auto; padding: 46px 16px calc(32px + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; gap: 12px; }
  main h2 { margin: 8px 0 0; }
  .you { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 14px 16px; display: flex; align-items: center; gap: 14px; }
  .lbl { display: block; font-size: 12px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; }
  .big { display: block; font-size: 32px; }
  .ok { color: var(--done); font-weight: 600; }
  .bigmedal { width: 72px; height: 72px; flex-direction: column; font-size: 11px; font-weight: 700; }
  .bigmedal .num { font-size: 26px; line-height: 1; }
  .chat { background: var(--f-soft-bg); color: var(--f-soft-fg); }
  .nextcard { display: flex; align-items: center; gap: 14px; width: 100%; padding: 12px; border: 0; border-radius: var(--radius); background: var(--f-soft-bg); color: var(--ink); text-align: left; cursor: pointer; transition: transform .12s ease; animation: pop .35s ease-out; }
  .nextcard:active { transform: scale(.98); }
  .nthumb { width: 56px; flex: none; }
  .ntext { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .nlabel { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--f-soft-fg); }
  .nname { font-family: var(--display); font-size: 19px; font-weight: 800; }
  .ncat { font-size: 13px; color: var(--muted); }
  .nplay { width: 52px; height: 52px; flex: none; border-radius: 14px; background: var(--f-btn-bg); display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 8px color-mix(in srgb, var(--f-btn-bg) 40%, transparent); }
  .alldone { padding: 14px; border-radius: var(--radius); background: var(--surface); border: 1px solid var(--line); text-align: center; font-weight: 650; }
  @keyframes pop { from { transform: translateY(8px); opacity: 0; } to { transform: none; opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .nextcard { animation: none; transition: none; } }
  .keep { font-size: 13px; font-weight: 500; opacity: .85; }
  .head { display: flex; justify-content: space-between; align-items: baseline; margin-top: 8px; }
  .head h2 { margin: 0; }
  ol.group { padding: 0; }
  .me { background: color-mix(in srgb, var(--accent) 12%, transparent); }
  .res { font-size: 19px; }
  .locked { font-size: 18px; opacity: .7; }
  .fix { height: 32px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--line); background: transparent; color: var(--muted); font-size: 12px; font-weight: 650; cursor: pointer; flex: none; }
  .fixed { color: var(--amber); font-weight: 600; }
  .stats3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
</style>
