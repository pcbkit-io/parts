// The catalogue's pages. Each is an address of its own: ?q= what is searched, ?c= a category,
// ?p= a part. A part and a category have a page of their own too (p/ne555/, c/power/ldo/), which
// main.rs writes for those who read a page without running it.
import { fieldOf, footprint, sized, symbol, symbolsOf } from './kicad.js';
import { tell } from './telemetry.js';

const REPOSITORY = 'https://github.com/pcbkit-io/parts';
const RAW = 'https://raw.githubusercontent.com/pcbkit-io/parts/main';
/** What KiCad's own manager of packages installs the library from. */
const PACKAGES_AT = 'https://kicad.pcbkit.io';
const LISTED = 48;
const [ID, NAME, MAKER, SUMMARY, CATEGORY, PACKAGES, DRAWN, PARTS] = [0, 1, 2, 3, 4, 5, 6, 7];

const main = document.querySelector('#main');
// Keep the catalogue root fixed as history moves between cards and categories.
const BASE = new URL(document.baseURI).pathname;
document.querySelector('base').href = BASE;
/** What page of ours an address is, as its query says it; none where it is a file. */
function asks(address) {
  if (!address.pathname.startsWith(BASE)) {
    return null;
  }
  const path = address.pathname.slice(BASE.length);
  const own = /^([pc])\/([a-z0-9_/]+?)\/?$/u.exec(path);
  if (path !== '' && own === null) {
    return null;
  }
  const params = new URLSearchParams(address.search);
  if (own !== null) {
    params.set(own[1], own[2]);
  }
  return params;
}
function count(number) {
  return number.toLocaleString('en-US');
}
function html(text) {
  return String(text ?? '').replaceAll(/[&<>"']/gu, (each) => `&#${String(each.codePointAt(0))};`);
}
function once(get) {
  let got;
  return async () => {
    got ??= get();
    try {
      return await got;
    } catch (error) {
      got = undefined;
      throw error;
    }
  };
}
async function got(address, as = 'json') {
  const answer = await fetch(address);
  if (!answer.ok) {
    throw new Error(`${address}: ${String(answer.status)}`);
  }
  return await answer[as]();
}
const home = once(async () => await got('home.json'));
const parts = once(async () => await got('catalogue.json'));
const words = once(async () => await got('words.json'));
function file(name) {
  return encodeURIComponent(name);
}

/** An address of PCBKit's own site, which learns that it was found here. */
function pcbkit(path = '') {
  return `https://pcbkit.io/${path}?utm_source=parts_library`;
}

function kindsOf({ categories }) {
  return categories.flatMap((top) => top.kinds);
}
const arrow =
  '<svg class="arr" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';

function search(value = '') {
  return `<div class="actions"><form class="field" role="search">
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M11 11l3.5 3.5" stroke="currentColor" stroke-width="1.3"/></svg>
  <input type="search" name="q" aria-label="Find a part" placeholder="Part number or keyword" autocomplete="off" spellcheck="false" maxlength="200" value="${html(value)}">
  <button type="button" data-clear${value === '' ? ' hidden' : ''}>Clear</button></form></div>`;
}

function trail(steps, place) {
  return `<nav aria-label="Where this page is"><ol class="trail">${steps
    .map(([to, label]) => `<li><a href="${to}">${html(label)}</a></li>`)
    .join('')}<li aria-current="page">${html(place)}</li></ol></nav>`;
}

function section(title, about, inside, id = '') {
  return `<section class="sec sec--flush"${id === '' ? '' : ` id="${id}"`}><div class="wrap">
  ${title === '' ? '' : `<div class="site-head"><h2 class="h3">${html(title)}${about === '' ? '' : `<span class="count">${html(about)}</span>`}</h2></div>`}
  ${inside}</div></section>`;
}

function tile(part) {
  return `<li><article class="tile tile--part">
  <div class="pic">${part[DRAWN] ? `<img src="models/${file(part[PACKAGES][0])}.webp" alt="" width="800" height="600" loading="lazy" decoding="async">` : `<span class="label">${part[PACKAGES].length === 0 ? 'Symbol only' : 'Footprint only'}</span>`}</div>
  <div class="tile__copy"><h3 class="h3"><a href="p/${part[ID]}/">${html(part[NAME])}</a></h3>
  <p>${html(part[SUMMARY])}</p>
  <span class="label">${[
    part[MAKER],
    part[PACKAGES].slice(0, 2).join(', ').replaceAll('-', '\u2011'),
    part[PARTS] > 1 ? `${count(part[PARTS])} symbols` : null,
  ]
    .filter((each) => each !== null && each !== '')
    .map(html)
    .join(' · ')}</span></div></article></li>`;
}

function command(name, text) {
  return `<figure class="cmd"><figcaption class="label">${name}</figcaption><pre>${html(text)}</pre><button type="button" class="label" data-copy>Copy</button></figure>`;
}

function unix(folder) {
  return `git clone --depth 1 ${REPOSITORY}.git ~/pcbkit-parts
mkdir -p ${folder}/3rdparty && cd ${folder}/3rdparty
mkdir -p symbols footprints 3dmodels
for each in symbols footprints 3dmodels; do ln -s ~/pcbkit-parts/$each $each/io_pcbkit_library; done`;
}
const WINDOWS = `git clone --depth 1 ${REPOSITORY}.git "%USERPROFILE%\\pcbkit-parts"
mkdir "%USERPROFILE%\\Documents\\KiCad\\10.0\\3rdparty"
cd /d "%USERPROFILE%\\Documents\\KiCad\\10.0\\3rdparty"
for %i in (symbols footprints 3dmodels) do (mkdir %i & mklink /J "%i\\io_pcbkit_library" "%USERPROFILE%\\pcbkit-parts\\%i")`;

/** The way into PCBKit, at the end of a page. */
function invitation(title, words, to = pcbkit(), label = 'Try PCBKit') {
  return `<section class="sec sec--flush"><div class="wrap"><div class="empty invitation"><h2 class="h2">${html(title)}</h2><p>${html(words)}</p><a class="btn" href="${to}">${html(label)} ${arrow}</a></div></div></section>`;
}

async function homePage() {
  const about = await home();
  const { counts, categories, release, light } = about;
  const shown = await got('parts/esp32_s3_wroom_1.json').catch(() => null);
  const lead = shown?.packages[0];
  return {
    title: 'PCBKit Parts: KiCad symbols, footprints and 3D models',
    body: `<header class="wrap page-head opening"><div class="opening__copy">
      <p class="kicker">PCBKit <span>/ parts for KiCad</span></p>
      <h1 class="display">Parts for KiCad, <em>fully drawn.</em></h1>
      <p class="lede">${count(counts.symbols)} symbols, ${count(counts.footprints)} footprints and ${count(counts.models)} 3D models in one free library, built from the manufacturers’ datasheets. It is the library PCBKit designs with. Take a single part, or install all of it.</p>
      ${search()}
      <div class="part__more"><a class="more" href="#install">Install all of it in KiCad ${arrow}</a><a class="more" href="${pcbkit()}">Design a board with it in PCBKit ${arrow}</a></div></div>
      ${lead?.[1] ? `<div class="opening__sheet"><div class="sheet__view"><img src="models/${file(lead[0])}.webp" alt="${html(shown.name)}" width="800" height="600">${sized(lead[1])}</div><a class="label" href="p/${shown.id}/">${html(shown.name)} · ${html(shown.maker)}</a></div>` : ''}</header>
      ${section(
        'By category',
        `${count(counts.parts)} parts and series`,
        `<ul class="cats">${categories
          .map(
            (top) =>
              `<li><h3 class="h3"><a href="c/${top.id}/">${html(top.name)}</a><span class="count">${count(top.count)}</span></h3><ul>${top.kinds
                .map(
                  (kind) =>
                    `<li><a href="c/${kind.id}/"><span>${html(kind.name)}</span><b>${count(kind.count)}</b></a></li>`,
                )
                .join('')}</ul></li>`,
          )
          .join('')}</ul>`,
      )}
      ${section(
        'Install in KiCad',
        `KiCad 10, a download of ${(release.size / 1e9).toFixed(1)} GB`,
        `<div class="ways ways--install"><ol class="steps"><li><span>In KiCad’s main window open <b>Plugin and Content Manager</b> and press <b>Manage...</b></span></li><li><span>Add the address on this page and save.</span></li><li><span>Choose <b>PCBKit</b> in the list, open <b>Libraries</b>, press <b>Install</b> at PCBKit Parts, then <b>Apply Pending Changes</b>.</span></li><li><span>The library is there as <b>PCM_pcbkit</b>, and KiCad offers new versions as they come out.</span></li></ol>
        <div class="install">${command('Address for KiCad', `${PACKAGES_AT}/repository.json`)}
        <div class="files"><div class="actions"><a class="btn" href="${release.address}">Download the package ${arrow}</a></div><p class="part__note">Version ${html(release.version)}. In the same window choose <b>Install from File...</b> and give it the archive as it is, packed.</p><p class="part__note">Short of room or on a slow line? <b>PCBKit Parts Light</b> is in the same list: all the symbols and footprints without the 3D models, <a class="link" href="${light.address}">${Math.max(1, Math.round(light.size / 1e6))} MB</a>. Install one of the two, not both.</p></div>
        <details><summary class="more">With git</summary><div class="install"><p class="part__note">Close KiCad, clone the library and link it into its folder for third-party libraries. To update, run <code>git pull</code> in the clone.</p>${command('macOS', unix('~/Documents/KiCad/10.0'))}${command('Linux', unix('~/.local/share/kicad/10.0'))}${command('Windows, Command Prompt', WINDOWS)}</div></details></div></div>`,
        'install',
      )}
      ${section(
        'Licence',
        '',
        `<div class="prose"><p>Use the library in any device you make, open or closed, personal or commercial, with no credit needed. If you share the library or its parts, credit PCBKit and keep the same licence, <a href="${REPOSITORY}/blob/main/LICENSE.md">CC BY-SA 4.0 with an exception for designs</a>. Boards designed by others <a href="${REPOSITORY}/blob/main/BOARDS.md">keep their authors’ terms</a>.</p>
        <p>Check the pinout, the footprint and the order code against the manufacturer’s datasheet before you order boards. Found a mistake? <a href="${REPOSITORY}/issues/new/choose">Open an issue</a>.</p></div>`,
        'licence',
      )}
      ${section(
        'Privacy',
        '',
        `<div class="prose"><p>We use PostHog, a service in the United States, to see how this site is used: the pages you open, what you click, search for and download, the page you came from, your IP address and the location derived from it, your browser, and errors. It reaches PostHog through pcbkit.io. Unless you allow cookies, none are set and nothing is recorded.</p><p>If you allow them, PostHog also sets cookies and records what you do here. What you type is hidden in recordings, and we keep them for 30 days. To change your answer, press Cookies at the bottom of the page.</p><p>GitHub hosts the site and its files. PCBKit’s <a href="${pcbkit('privacy')}">privacy policy</a> says who runs it and how to reach us.</p></div>`,
        'privacy',
      )}
      ${invitation('Design the whole device.', 'PCBKit gives your AI agent this library and a workshop round it: schematic, board, firmware and case, drawn live as it works.')}`,
  };
}

/** The parts that hold every word asked, those named so first. */
async function found(query) {
  const [listed, said] = await Promise.all([parts(), words()]);
  const asked = query.toLowerCase().split(/\s+/u).filter(Boolean);
  const whole = asked.join(' ');
  const ranked = [];
  each: for (const [at, part] of listed.entries()) {
    const name = part[NAME].toLowerCase();
    const own = said[at].toLowerCase();
    const rest = `${part[MAKER] ?? ''} ${part[SUMMARY]} ${part[PACKAGES].join(' ')}`.toLowerCase();
    let rank = 0;
    for (const word of asked) {
      if (name.includes(word)) {
        rank += name.startsWith(word) ? 0 : 1;
      } else if (own.includes(word)) {
        rank += 2;
      } else if (rest.includes(word)) {
        rank += 6;
      } else {
        continue each;
      }
    }
    if (name === whole) {
      rank -= 5;
    } else if (` ${own} `.includes(` ${whole} `)) {
      rank -= 3;
    }
    ranked.push([rank, part]);
  }
  return ranked
    .toSorted((a, b) => a[0] - b[0] || a[1][NAME].length - b[1][NAME].length)
    .map(([, part]) => part);
}

function list(listed, page, params) {
  if (listed.length === 0) {
    return `<div class="empty"><h2 class="h3">No matching parts</h2><p>Try a shorter query or a part number. If the library should have it, <a class="link" href="${REPOSITORY}/issues/new?template=new_part.yml">ask for it</a>.</p></div>`;
  }
  function at(next) {
    const to = new URLSearchParams(params);
    if (next === 0) {
      to.delete('page');
    } else {
      to.set('page', String(next + 1));
    }
    return `?${to}`;
  }
  const more = (page + 1) * LISTED < listed.length;
  return `<ul class="tiles">${listed
    .slice(page * LISTED, (page + 1) * LISTED)
    .map(tile)
    .join('')}</ul>${
    page > 0 || more
      ? `<nav class="pages" aria-label="Pages">${page > 0 ? `<a class="btn btn--ghost" href="${at(page - 1)}">Previous</a>` : '<span></span>'}<span class="label pages__at">${count(page + 1)} of ${count(Math.ceil(listed.length / LISTED))}</span>${more ? `<a class="btn btn--ghost" href="${at(page + 1)}">Next</a>` : '<span></span>'}</nav>`
      : ''
  }`;
}

function pageOf(params) {
  return Math.max(0, Math.trunc(Number(params.get('page') ?? 1)) - 1 || 0);
}

let last = '';
let settling;
/** Tells of a search once its typing has settled, and once however often it is drawn. */
function searched(query, number) {
  clearTimeout(settling);
  settling = setTimeout(() => {
    if (query !== last) {
      last = query;
      tell('parts_searched', { query, found: number });
    }
  }, 1500);
}

async function searchPage(params) {
  const query = params.get('q').slice(0, 200);
  const listed = await found(query);
  searched(query, listed.length);
  return {
    title: `${query} · PCBKit Parts`,
    body: `<header class="wrap page-head">${trail([['./', 'Parts']], 'Search')}<h1 class="display display--small">Results for <em>${html(query)}</em></h1>${search(query)}</header>
      ${section(`${count(listed.length)} found`, '', list(listed, pageOf(params), params))}`,
  };
}

async function categoryPage(params) {
  const asked = params.get('c');
  const [about, listed] = await Promise.all([home(), parts()]);
  const kinds = kindsOf(about);
  const top = about.categories.find(({ id }) => id === asked.split('/')[0]);
  const kind = kinds.find(({ id }) => id === asked);
  if (top === undefined || (asked.includes('/') && kind === undefined)) {
    return missing();
  }
  const own = listed.filter((part) =>
    kind === undefined
      ? kinds[part[CATEGORY]]?.id.startsWith(`${top.id}/`)
      : kinds[part[CATEGORY]]?.id === kind.id,
  );
  const name = kind?.name ?? top.name;
  return {
    canonical: `https://pcbkit.io/parts/category/${asked}`,
    title: `${name} for KiCad`,
    body: `<header class="wrap page-head">${trail([['./', 'Parts'], ...(kind === undefined ? [] : [[`c/${top.id}/`, top.name]])], name)}<h1 class="display display--small">${html(name)}</h1>${kind === undefined ? '' : `<p class="lede">${html(kind.about)}.</p>`}<a class="more" href="${pcbkit(`parts/category/${asked}`)}">Compare their ratings in PCBKit ${arrow}</a></header>
      <section class="sec sec--flush"><div class="wrap split"><nav class="tabs kinds" aria-label="${html(top.name)}"><a href="c/${top.id}/"${kind === undefined ? ' aria-current="page"' : ''}><span>All</span><b>${count(top.count)}</b></a>${top.kinds
        .map(
          (each) =>
            `<a href="c/${each.id}/"${each === kind ? ' aria-current="page"' : ''}><span>${html(each.name)}</span><b>${count(each.count)}</b></a>`,
        )
        .join('')}</nav><div>${list(own, pageOf(params), params)}</div></div></section>`,
  };
}

function plain(address) {
  return /^https?:\/\//u.test(address) ? address : '';
}

async function partPage(params) {
  const id = params.get('p');
  const part = /^[a-z0-9_]+$/u.test(id) ? await got(`parts/${id}.json`).catch(() => null) : null;
  if (part === null) {
    return missing();
  }
  const [about, library] = await Promise.all([
    home(),
    part.symbols.length === 0 ? '' : got(`symbols/${id}.kicad_sym`, 'text'),
  ]);
  const symbols = library === '' ? new Map() : symbolsOf(library);
  const texts = new Map();
  async function land(name) {
    if (!texts.has(name)) {
      texts.set(name, await got(`footprints/${file(name)}.kicad_mod`, 'text'));
    }
    return texts.get(name);
  }
  const top = about.categories.find((each) => each.id === part.category.split('/')[0]);
  const kind = top?.kinds.find((each) => each.id === part.category);
  const first = symbols.values().next().value;
  const datasheet = first === undefined ? '' : plain(fieldOf(first, 'Datasheet'));
  const several = part.packages.length > 1;
  const listed = [...symbols.values()];
  function row(node) {
    const lcsc = fieldOf(node, 'LCSC');
    const on = fieldOf(node, 'Footprint').replace(/^.*?:/u, '');
    return `<tr><th scope="row" data-column="Symbol"><button type="button" class="link" data-symbol="${html(node[1])}">${html(node[1])}</button></th><td data-column="Maker">${html(fieldOf(node, 'Manufacturer'))}</td><td data-column="Footprint">${html(on)}</td><td data-column="LCSC">${/^C\d+$/u.test(lcsc) ? `<a class="link nowrap" href="https://www.lcsc.com/product-detail/${lcsc}.html" target="_blank" rel="noreferrer">${lcsc}</a>` : ''}</td></tr>`;
  }
  const kept = 60;
  return {
    canonical: `https://pcbkit.io/parts/${id}`,
    title: `${part.name}: KiCad symbol, footprint and 3D model`,
    body: `<header class="wrap page-head page-head--part">${trail([['./', 'Parts'], ...(top === undefined ? [] : [[`c/${top.id}/`, top.name]]), ...(kind === undefined ? [] : [[`c/${kind.id}/`, kind.name]])], part.name)}</header>
      <section class="sec sec--flush"><div class="wrap part"><div class="sheet"><div class="sheet__view" data-view></div><div class="tabs views" role="group" aria-label="Drawing">${[
        ['model', '3D model'],
        ['footprint', 'Footprint'],
        ['symbol', 'Symbol'],
      ]
        .map(([view, label]) => `<button type="button" data-show="${view}">${label}</button>`)
        .join('')}</div></div>
      <div class="part__copy"><h1 class="h2">${html(part.name)}</h1>${part.maker === null ? '' : `<p class="label">${html(part.maker)}</p>`}<p>${html(part.summary)}</p>
      ${several ? `<label class="choice"><span class="label">Footprint</span><select data-package>${part.packages.map(([name]) => `<option>${html(name)}</option>`).join('')}</select></label>` : ''}
      <ul class="specs" data-specs></ul>
      <div class="actions"><a class="btn" href="${pcbkit(`parts/${id}`)}">Try in PCBKit ${arrow}</a></div>
      <p class="part__note">Its ratings, pinout and design notes are there, and your AI agent can place it on a board.</p>
      <div class="files"><span class="label">Download for KiCad</span><div class="actions" data-files></div></div>
      <p class="part__note">In the <a class="link" href="./#install">installed library</a> the three are already linked to each other.</p>
      <p class="part__more">${datasheet === '' ? '' : `<a class="more" href="${html(datasheet)}" target="_blank" rel="noreferrer">Datasheet ${arrow}</a>`}<a class="more" href="${REPOSITORY}/issues/new?template=mistake.yml&part=${file(part.name)}">Report a mistake ${arrow}</a></p></div></div></section>
      ${listed.length < 2 && fieldOf(first ?? [], 'LCSC') === '' ? '' : section('Symbols', count(listed.length), `<table class="table table--codes"><thead><tr><th scope="col">Symbol</th><th scope="col">Maker</th><th scope="col">Footprint</th><th scope="col">LCSC</th></tr></thead><tbody>${listed.slice(0, kept).map(row).join('')}</tbody></table>${listed.length > kept ? `<p class="pages"><button type="button" class="btn btn--ghost" data-rest>Show all ${count(listed.length)}</button></p>` : ''}`)}
      <div data-beside></div>
      ${invitation(`Put the ${part.name} on a board.`, 'Tell your AI agent what you want to make. In PCBKit it draws the schematic, lays out the board and runs the firmware while you watch.', pcbkit(`parts/${id}`), 'Try in PCBKit')}`,
    shown() {
      let [chosen] = part.packages[0] ?? [];
      let named =
        part.symbols.find((name) =>
          fieldOf(symbols.get(name) ?? [], 'Footprint').endsWith(`:${chosen}`),
        ) ?? part.symbols[0];
      let view = part.packages.length > 0 ? 'footprint' : 'symbol';
      if (part.packages[0]?.[1]) {
        view = 'model';
      }
      function sizeOf(name) {
        return part.packages.find(([each]) => each === name)?.[1] ?? null;
      }
      async function draw() {
        const size = sizeOf(chosen);
        const has = {
          model: size !== null,
          footprint: chosen !== undefined,
          symbol: named !== undefined,
        };
        if (!has[view]) {
          view = has.footprint ? 'footprint' : 'symbol';
        }
        for (const button of main.querySelectorAll('[data-show]')) {
          button.disabled = !has[button.dataset.show];
          button.setAttribute('aria-pressed', String(button.dataset.show === view));
        }
        const text = chosen === undefined ? '' : await land(chosen);
        const design = /Drawn after a design by .*?(?=")/u.exec(text)?.[0] ?? '';
        const span =
          size === null
            ? []
            : size.high.map((high, at) => Math.round((high - size.low[at]) * 100) / 100);
        main.querySelector('[data-specs]').innerHTML = [
          ['Footprint', several ? '' : chosen],
          ['Size', span.length === 0 ? '' : `${span.join(' × ')} mm`],
          ['Symbol', named],
          ['Design', design.replace(/^Drawn after a design by /u, '')],
        ]
          .filter(([, said]) => said)
          .map(([label, said]) => `<li><span>${label}</span><span>${html(said)}</span></li>`)
          .join('');
        main.querySelector('[data-files]').innerHTML = [
          has.symbol && ['Symbol', `symbols/${id}.kicad_sym`, `${id}.kicad_sym`],
          has.footprint && [
            'Footprint',
            `footprints/${file(chosen)}.kicad_mod`,
            `${chosen}.kicad_mod`,
          ],
          has.model && [
            '3D model',
            `${RAW}/3dmodels/pcbkit.3dshapes/${file(chosen)}.stpZ`,
            `${chosen}.stpZ`,
          ],
        ]
          .filter(Boolean)
          .map(
            ([label, address, name]) =>
              `<a class="btn btn--sm btn--ghost" href="${address}" download="${html(name)}" data-file="${label.toLowerCase()}" data-part="${id}">${label}</a>`,
          )
          .join('');
        const place = main.querySelector('[data-view]');
        const label = `${part.name}, ${view}`;
        place.innerHTML =
          view === 'model'
            ? `<img src="models/${file(chosen)}.webp" alt="${html(label)}" width="800" height="600">${sized(size)}`
            : ((view === 'footprint'
                ? footprint(text, label)
                : symbol(symbols.get(named), label)) ?? '');
      }
      main.querySelector('[data-package]')?.addEventListener('change', ({ target }) => {
        chosen = target.value;
        named =
          part.symbols.find((name) =>
            fieldOf(symbols.get(name) ?? [], 'Footprint').endsWith(`:${chosen}`),
          ) ?? named;
        void draw();
      });
      main.addEventListener(
        'click',
        ({ target }) => {
          const show = target.closest('[data-show]')?.dataset.show;
          const pick = target.closest('[data-symbol]')?.dataset.symbol;
          if (target.closest('[data-rest]') !== null) {
            main.querySelector('tbody').innerHTML = listed.map(row).join('');
            target.closest('p').remove();
          }
          if (show === undefined && pick === undefined) {
            return;
          }
          view = show ?? 'symbol';
          if (pick !== undefined) {
            named = pick;
            const on = fieldOf(symbols.get(pick), 'Footprint').replace(/^.*?:/u, '');
            if (part.packages.some(([name]) => name === on)) {
              chosen = on;
              const select = main.querySelector('[data-package]');
              if (select !== null) {
                select.value = on;
              }
            }
            main.querySelector('.sheet').scrollIntoView({ block: 'center', behavior: 'smooth' });
          }
          void draw();
        },
        { signal: leaving.signal },
      );
      void draw();
      void more(part, kind, kindsOf(about));
    },
  };
}

/** Draws the parts that stand beside this one in its category, once the list has come. */
async function more(part, kind, kinds) {
  const every = await parts();
  const at = kinds.findIndex((each) => each.id === part.category);
  const beside = every.filter((each) => each[CATEGORY] === at);
  const here = beside.findIndex((each) => each[ID] === part.id);
  const near = [...beside.slice(here + 1), ...beside.slice(0, here)].slice(0, 4);
  const place = main.querySelector('[data-beside]');
  if (near.length > 0 && place !== null) {
    place.innerHTML = section(
      `More in ${kind?.name ?? 'this category'}`,
      '',
      `<ul class="tiles">${near.map(tile).join('')}</ul>`,
    );
  }
}

function missing() {
  return {
    title: 'Not here · PCBKit Parts',
    body: `<header class="wrap page-head">${trail([['./', 'Parts']], 'Not here')}<h1 class="display display--small">This part is not here.</h1><p class="lede">It may have another name now. Search for it by its number.</p>${search()}</header>`,
  };
}

let leaving = new AbortController();
let turn = 0;

/** The page an address asks for, or the word that it did not load. */
async function drawn(params) {
  try {
    if (params.has('p')) {
      return await partPage(params);
    }
    if ((params.get('q') ?? '').trim() !== '') {
      return await searchPage(params);
    }
    return await (params.has('c') ? categoryPage(params) : homePage());
  } catch (error) {
    console.error(error);
    return {
      title: 'PCBKit Parts',
      body: `<header class="wrap page-head"><h1 class="display display--small">The catalogue did not load.</h1><p class="lede">Check your connection and <a class="link" href="${html(location.href)}">try again</a>.</p></header>`,
    };
  }
}

async function show({ keep = false } = {}) {
  const mine = ++turn;
  const params = asks(new URL(location.href)) ?? new URLSearchParams();
  const page = await drawn(params);
  if (mine !== turn) {
    return;
  }
  const typing = keep ? document.activeElement?.matches('.field input') === true : false;
  const typed = typing ? main.querySelector('.field input') : null;
  const [value, caret] = [typed?.value, typed?.selectionStart];
  leaving.abort();
  leaving = new AbortController();
  document.title = page.title;
  document.querySelector('link[rel="canonical"]').href = page.canonical ?? document.baseURI;
  main.innerHTML = page.body;
  page.shown?.();
  if (typing) {
    const input = main.querySelector('.field input');
    if (input !== null) {
      input.value = value;
      input.focus();
      input.setSelectionRange(caret, caret);
      main.querySelector('[data-clear]').hidden = value === '';
    }
  }
  if (location.hash.length > 1) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } else if (!keep) {
    scrollTo(0, history.state?.at ?? 0);
  }
}

function go(address, { replace = false, keep = false } = {}) {
  if (!replace) {
    history.replaceState({ at: scrollY }, '');
  }
  history[replace ? 'replaceState' : 'pushState'](null, '', address);
  void show({ keep });
}

/** Copies the command beside a button and says so on it. */
async function copied(button) {
  const text = button.parentElement.querySelector('pre').textContent;
  tell('library_taken', { how: text.startsWith('https://') ? 'address' : 'git' });
  await navigator.clipboard.writeText(text);
  button.textContent = 'Copied';
  setTimeout(() => (button.textContent = 'Copy'), 2000);
}

history.scrollRestoration = 'manual';
addEventListener('popstate', () => void show());

document.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (
    link !== null &&
    !event.defaultPrevented &&
    event.button === 0 &&
    !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
  ) {
    const to = new URL(link.href);
    // The page's base is the site's first page, so a place on this one is said by the hash alone.
    const hash = link.getAttribute('href').startsWith('#') ? to.hash : '';
    const here = to.origin === location.origin && asks(to) !== null;
    if (here && !link.hasAttribute('download') && link.target === '') {
      event.preventDefault();
      if (
        hash !== '' ||
        (to.pathname === location.pathname && to.search === location.search && to.hash !== '')
      ) {
        document.getElementById(to.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
      } else {
        go(to.href);
      }
    }
  }
  const copy = event.target.closest('[data-copy]');
  if (copy !== null) {
    void copied(copy);
  }
  if (event.target.closest('[data-clear]') !== null) {
    const input = main.querySelector('.field input');
    input.value = '';
    input.focus();
    go('./', { replace: true, keep: true });
  }
});

let typing;
document.addEventListener('input', ({ target }) => {
  if (!target.matches('.field input')) {
    return;
  }
  main.querySelector('[data-clear]').hidden = target.value === '';
  clearTimeout(typing);
  const first = !new URLSearchParams(location.search).has('q');
  typing = setTimeout(() => {
    const query = target.value.trim();
    go(query === '' ? './' : `?${new URLSearchParams({ q: query })}`, {
      replace: !first,
      keep: true,
    });
  }, 200);
});
document.addEventListener('submit', (event) => {
  event.preventDefault();
});
document.addEventListener('focusin', ({ target }) => {
  // What a search reads is on its way before the first letter.
  if (target.matches('.field input')) {
    void Promise.all([parts(), words()]).catch(() => null);
  }
});

void show();
