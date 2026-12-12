/**
 * Fetch public WSS content into memory. Remote media URLs pass through unchanged. `roles` (data/roles.json) adds
 * the career roles the API lacks.
 */
export async function loadWssContent(sources, { signal, roles = {} } = {}) {
  const api = (process.env.WSS_API ?? sources.apiBase).replace(/\/$/, '');
  const events = new Map();
  async function getEvent(eventId) {
    const response = await fetch(`${api}/event/`, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30_000)]) : AbortSignal.timeout(30_000), cache: 'no-store', headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`GET event: HTTP ${response.status}`);
    const items = await response.json();
    const event = Array.isArray(items) ? items.find((item) => item.id === eventId) : null;
    if (!event || !Number.isSafeInteger(event.order) || event.order <= 0 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(event.starting_date) || !/^\d{4}-\d{2}-\d{2}$/.test(event.ending_date)) throw new Error('Invalid or missing event in API response');
    return { id: event.id, order: event.order, startDate: event.starting_date, endDate: event.ending_date };
  }
  async function getSessions(kind, eventId) {
    if (!Number.isSafeInteger(eventId) || eventId <= 0) throw new Error('Invalid API event ID');
    const path = `${api}/${kind}/${eventId}/`;
    const response = await fetch(path, {
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30_000)]) : AbortSignal.timeout(30_000),
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`GET ${kind}/${eventId}: HTTP ${response.status}`);
    const items = await response.json();
    if (!Array.isArray(items)) throw new Error(`Invalid ${kind} response: expected an array`);
    // A seminar the website lists before its speaker is set has no video to make yet.
    if (kind === 'seminar') items.splice(0, items.length, ...items.filter((item) => item?.speaker != null));
    for (const item of items) {
      const sub = item?.sub_event;
      if (!sub || typeof sub.name !== 'string' || !sub.name.trim() ||
          !/^\d{4}-\d{2}-\d{2}$/.test(sub.date) ||
          !/^\d{2}:\d{2}:\d{2}$/.test(sub.starting_time) ||
          !/^\d{2}:\d{2}:\d{2}$/.test(sub.ending_time) ||
          !['P', 'V', 'H'].includes(sub.venue) || typeof sub.description !== 'string') {
        throw new Error(`Invalid session in ${kind} response`);
      }
      const people = kind === 'round-table' ? item.speakers : [item.speaker];
      if (!Array.isArray(people)) throw new Error('Invalid panel speakers');
      for (const person of people) validateSpeaker(person);
    }
    return items.sort((a, b) =>
      `${a.sub_event.date} ${a.sub_event.starting_time}`.localeCompare(`${b.sub_event.date} ${b.sub_event.starting_time}`));
  }
  function seminars(eventId) {
    if (!events.has(eventId)) events.set(eventId, getSessions('seminar', eventId));
    return events.get(eventId);
  }
  const tables = new Map();
  function roundTablesOf(eventId) {
    if (!tables.has(eventId)) tables.set(eventId, getSessions('round-table', eventId));
    return tables.get(eventId);
  }
  const picks = sources.featured;
  if (!Array.isArray(picks) || !picks.length) throw new Error('data/sources.json needs a non-empty "featured" list of speakers');
  const tablePicks = sources.roundTables ?? [];
  if (!Array.isArray(tablePicks)) throw new Error('data/sources.json "roundTables" must be a list');
  const [archive, panels, event, tableLists, ...seminarLists] = await Promise.all([
    seminars(sources.speakers.eventId),
    roundTablesOf(sources.speakers.eventId),
    getEvent(sources.speakers.eventId),
    Promise.all(tablePicks.map((pick) => (pick?.manual ? [] : roundTablesOf(pick?.eventId)))),
    ...picks.map((pick) => (pick?.manual ? [] : seminars(pick?.eventId))),
  ]);
  if (!archive.length) throw new Error('The selected edition has no seminar speakers');
  const slugs = new Set();
  const featured = picks.map((pick, i) => {
    if (!pick || typeof pick.name !== 'string' || !pick.name.trim()) throw new Error(`Featured speaker ${i + 1} needs a name`);
    const item = seminarLists[i].find((s) => s.speaker.name.trim().toLowerCase() === pick.name.trim().toLowerCase());
    if (!item && !pick.manual) throw new Error(`No seminar by "${pick.name}" in event ${pick.eventId} (set "manual": true to define the speaker in data/sources.json)`);
    const slug = speakerSlug(pick.name);
    if (!slug) throw new Error(`Cannot make a composition ID from "${pick.name}"`);
    if (slugs.has(slug)) throw new Error(`Featured speaker listed twice: ${pick.name}`);
    slugs.add(slug);
    const durations = pick.durations ?? null;
    if (durations != null && (typeof durations !== 'object' || Array.isArray(durations) ||
        Object.entries(durations).some(([k, v]) => !['intro', 'reveal', 'career', 'about', 'talk', 'cta'].includes(k) || !(typeof v === 'number' && v > 0)))) {
      throw new Error(`Invalid durations for ${pick.name}: seconds by scene type (intro, reveal, career, about, talk, cta)`);
    }
    const person = item ? toSpeaker(item.speaker) : { id: 0, name: pick.name.trim(), role: '', organization: '', institution: '', orgLogo: null, photo: null, career: [], bio: '' };
    const sub = item?.sub_event ?? { name: '', date: '', starting_time: '00:00:00', ending_time: '00:00:00', venue: 'V', description: '' };
    return {
      slug,
      durations,
      speaker: {
        ...person,
        intro: (person.bio.match(/[^.!?]+(?:[.!?]+|$)/g) ?? []).slice(0, 2).map((s) => s.trim()).join(' '),
        highlights: [],
      },
      talk: {
        title: sub.name.trim(),
        date: sub.date,
        start: sub.starting_time.slice(0, 5),
        end: sub.ending_time.slice(0, 5),
        mode: sub.venue === 'P' ? 'In-person' : sub.venue === 'H' ? 'Hybrid' : 'Online',
        abstract: sub.description.replace(/\s+/g, ' ').trim(),
        keywords: [],
      },
    };
  });
  const content = {
    speakersData: {
      event,
      speakers: archive.map((s) => ({ ...toSpeaker(s.speaker), talk: s.sub_event.name.trim() })),
      roundTables: panels.map((p) => ({ title: p.sub_event.name.trim(), speakers: p.speakers.map(toSpeaker) })),
    },
    featured,
    roundTables: tablePicks.map((pick, i) => toRoundTable(pick, tableLists[i], i)),
  };
  applyCareerOverrides(content, sources);
  applyCareerRoles(content, roles);
  featured.forEach((data, i) => applySpeakerEdits(data, picks[i].edits ?? {}, sources));
  content.roundTables.forEach((table, i) => applyRoundTableEdits(table, tablePicks[i], sources));
  return content;
}

const everyone = ({ speakersData, featured, roundTables = [] }) =>
  [...speakersData.speakers, ...speakersData.roundTables.flatMap((table) => table.speakers), ...featured.map((f) => f.speaker), ...roundTables.flatMap((t) => t.panelists)];

const ROUND_TABLE_SCENES = ['intro', 'panel', 'reveal', 'background', 'topic', 'cta'];

/**
 * A round table from `sources.roundTables[]`: the API session whose name matches `title` (or the event's only one),
 * its panelists in API order. `manual: true` builds it from `edits` and `panelists` alone.
 */
function toRoundTable(pick, list, i) {
  if (!pick || typeof pick !== 'object') throw new Error(`Round table ${i + 1} is not an object`);
  const lower = (s) => s.trim().toLowerCase();
  let item = null;
  if (!pick.manual) {
    item = typeof pick.title === 'string'
      ? list.find((t) => lower(t.sub_event.name) === lower(pick.title))
      : list.length === 1 ? list[0] : null;
    if (!item) throw new Error(`No round table ${pick.title ? `"${pick.title}"` : '(give a "title")'} in event ${pick.eventId}; tables there: ${list.map((t) => `"${t.sub_event.name.trim()}"`).join(', ') || 'none'}`);
  }
  const sub = item?.sub_event ?? { name: pick.title ?? '', date: '', starting_time: '00:00:00', ending_time: '00:00:00', venue: 'V', description: '' };
  const title = sub.name.trim();
  const slug = pick.slug ?? speakerSlug(title).split('-').slice(0, 3).join('-');
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) throw new Error(`Invalid round table slug for "${title}"`);
  const durations = pick.durations ?? null;
  if (durations != null && (typeof durations !== 'object' || Object.entries(durations).some(([k, v]) => !ROUND_TABLE_SCENES.includes(k) || !(typeof v === 'number' && v > 0)))) {
    throw new Error(`Invalid durations for round table ${slug}: seconds by scene type (${ROUND_TABLE_SCENES.join(', ')})`);
  }
  let people = item ? item.speakers.map(toSpeaker) : (pick.panelists ?? []).map((name, id) => ({ id: id + 1, name, role: '', organization: '', institution: '', orgLogo: null, photo: null, career: [], bio: '' }));
  if (!people.length) throw new Error(`Round table ${slug} has no panelists`);
  // `order`: the panelists announced first, by name; the rest follow in API order. A panelist's video shows the ones
  // announced before them and keeps the later ones unknown.
  if (pick.order != null) {
    if (!Array.isArray(pick.order)) throw new Error(`Invalid order for round table ${slug}: a list of names`);
    const ranked = pick.order.map((name) => {
      const p = people.find((q) => lower(q.name) === lower(String(name)));
      if (!p) throw new Error(`Round table ${slug} orders someone not on the panel: ${name}`);
      return p;
    });
    people = [...ranked, ...people.filter((p) => !ranked.includes(p))];
  }
  // `unannounced`: seats on the panel whose panelist isn't on the website yet. They come last, always as an unknown
  // silhouette, and get no video of their own.
  const unannounced = pick.unannounced ?? 0;
  if (!Number.isInteger(unannounced) || unannounced < 0) throw new Error(`Invalid unannounced for round table ${slug}: a count of seats`);
  for (let k = 1; k <= unannounced; k++) {
    people.push({ id: -k, name: `Unannounced ${k}`, role: '', organization: '', institution: '', orgLogo: null, photo: null, career: [], bio: '', unannounced: true });
  }
  const slugs = new Set();
  return {
    slug,
    durations,
    kicker: typeof pick.kicker === 'string' ? pick.kicker : null,
    title,
    abstract: sub.description.replace(/\s+/g, ' ').trim(),
    points: [],
    date: sub.date,
    start: sub.starting_time.slice(0, 5),
    end: sub.ending_time.slice(0, 5),
    mode: sub.venue === 'P' ? 'In-person' : sub.venue === 'H' ? 'Hybrid' : 'Online',
    venue: null,
    panelists: people.map((p) => {
      const own = speakerSlug(p.name);
      if (slugs.has(own)) throw new Error(`Panelist listed twice in ${slug}: ${p.name}`);
      slugs.add(own);
      return { ...p, slug: own, scientific: [], industrial: [] };
    }),
  };
}

/** Academic organizations go under the scientific background when a panelist's background is derived from their career. */
const ACADEMIC = /universit|institut|college|school|academ|polytechn|\b(epfl|eth|mit|ipm|kaist|caltech|cnrs|inria)\b|research (center|centre)/i;

/**
 * Editorial details of a round table (`sources.roundTables[]`): `edits` {title, abstract, points (the abstract as short
 * points for the topic scene), date, start, end, mode, venue} over the API session, and `people` by name: speaker edits (role, organization, institution, photo, orgLogo,
 * sealScale) and the two background lists shown on the panelist's own video, `scientific` and `industrial`. An entry
 * is "Label: Title @ Place" or { label, title, place, logo }. A panelist without either list gets them from their
 * career: academic organizations scientific, the rest industrial.
 */
function applyRoundTableEdits(table, pick, { logos = {} }) {
  const lower = (s) => s.trim().toLowerCase();
  const localLogos = new Map(Object.entries(logos).map(([n, path]) => [lower(n), path]));
  const media = (value) => {
    if (value == null || value === '') return null;
    if (typeof value !== 'string') throw new Error('Invalid media value in round table edits');
    return /^https?:\/\//.test(value) ? mediaUrl(value) : value;
  };
  for (const [key, value] of Object.entries(pick.edits ?? {})) {
    if (key === 'points') {
      // The abstract as short points for the topic scene.
      if (!Array.isArray(value) || value.some((k) => typeof k !== 'string' || !k.trim())) throw new Error(`Invalid points for round table ${table.slug}`);
      table.points = value.map((k) => k.trim());
      continue;
    }
    if (!['title', 'abstract', 'date', 'start', 'end', 'mode', 'venue'].includes(key)) throw new Error(`Unknown round table edit: ${key}`);
    table[key] = String(value).trim();
  }
  if (!table.title) throw new Error(`Round table ${table.slug} needs a title (edits.title)`);
  const people = pick.people ?? {};
  for (const name of Object.keys(people)) {
    if (!name.startsWith('$') && !table.panelists.some((p) => lower(p.name) === lower(name))) throw new Error(`Round table ${table.slug} edits someone not on the panel: ${name}`);
  }
  const known = new Map();
  for (const p of table.panelists) for (const o of [{ name: p.institution, logo: p.orgLogo }, ...p.career]) if (o.name && o.logo && !known.has(lower(o.name))) known.set(lower(o.name), o.logo);
  const logoOf = (place) => (place ? known.get(lower(place)) ?? localLogos.get(lower(place)) ?? null : null);
  const entry = (e) => {
    if (typeof e === 'string') {
      const [head, place] = e.split(/\s+@\s+/);
      const colon = head.indexOf(':');
      e = colon > 0 ? { label: head.slice(0, colon), title: head.slice(colon + 1), place } : { title: head, place };
    }
    if (!e || typeof e.title !== 'string' || !e.title.trim()) throw new Error(`Invalid background entry in round table ${table.slug}`);
    const place = typeof e.place === 'string' && e.place.trim() ? e.place.trim() : null;
    return { label: typeof e.label === 'string' && e.label.trim() ? e.label.trim() : null, title: e.title.trim(), place, logo: e.logo !== undefined ? media(e.logo) : logoOf(place) };
  };
  for (const p of table.panelists) {
    const edits = Object.entries(people).find(([name]) => lower(name) === lower(p.name))?.[1] ?? {};
    for (const key of ['role', 'organization', 'institution']) if (typeof edits[key] === 'string') p[key] = edits[key].trim();
    for (const key of ['photo', 'orgLogo']) if (edits[key] !== undefined) p[key] = media(edits[key]);
    if (typeof edits.sealScale === 'number' && edits.sealScale > 0) p.sealScale = edits.sealScale;
    if (edits.industrialFirst === true) p.industrialFirst = true;
    if (edits.scientific != null || edits.industrial != null) {
      for (const key of ['scientific', 'industrial']) {
        if (edits[key] != null && !Array.isArray(edits[key])) throw new Error(`Invalid ${key} background for ${p.name}`);
        p[key] = (edits[key] ?? []).map(entry);
      }
    } else {
      const steps = p.career.map((o) => ({ label: null, title: o.role ?? o.name, place: o.role ? o.name : null, logo: o.logo ?? logoOf(o.name) }));
      p.scientific = steps.filter((s, i) => ACADEMIC.test(p.career[i].name));
      p.industrial = steps.filter((s, i) => !ACADEMIC.test(p.career[i].name));
    }
  }
}

/** Composition-safe ID from a name: "Karl Friston" -> "karl-friston". */
export const speakerSlug = (name) =>
  name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Editorial career roles (`data/roles.json`): by person, then by organization as named in their career. An API role
 * wins. A person or organization that isn't in the API content is an error, so stale entries can't slip through.
 */
function applyCareerRoles(content, roles) {
  const key = (name) => name.trim().toLowerCase();
  const people = everyone(content);
  for (const [name, byOrg] of Object.entries(roles)) {
    if (name.startsWith('$')) continue;
    if (!byOrg || typeof byOrg !== 'object' || Array.isArray(byOrg)) throw new Error(`Invalid roles for ${name}`);
    const matches = people.filter((p) => key(p.name) === key(name));
    if (!matches.length) throw new Error(`Roles for someone not in the API: ${name}`);
    for (const [org, entry] of Object.entries(byOrg)) {
      if (!entry || typeof entry.role !== 'string' || !entry.role.trim() || typeof entry.source !== 'string' || !entry.source.trim()) {
        throw new Error(`Invalid role for ${name} at ${org}: needs a role and a source`);
      }
      for (const p of matches) {
        const step = p.career.find((c) => key(c.name) === key(org));
        if (!step) throw new Error(`Role for ${name} at ${org}, which is not in their career`);
        step.role ??= entry.role.trim();
      }
    }
  }
}

/**
 * Manual edits to a featured speaker (`sources.featured[].edits`), applied over the API data, or over an empty
 * speaker when `manual` is set. Every field is optional. Text: role, organization, institution, bio, intro.
 * Media (URL, or a path under public/): photo, orgLogo. Lists: highlights, career (names, or {name, logo, role, current}).
 * Talk: edits.talk = { title, date, start, end, mode, abstract, keywords (a list, shown as chips under the abstract) }.
 */
function applySpeakerEdits({ speaker, talk }, edits, { logos = {} }) {
  const lower = (s) => s.trim().toLowerCase();
  const localLogos = new Map(Object.entries(logos).map(([n, path]) => [lower(n), path]));
  const known = new Map();
  for (const o of [{ name: speaker.institution, logo: speaker.orgLogo }, ...speaker.career]) if (o.name && o.logo) known.set(lower(o.name), o.logo);
  const media = (value) => {
    if (value == null || value === '') return null;
    if (typeof value !== 'string') throw new Error('Invalid media value in speaker edits');
    return /^https?:\/\//.test(value) ? mediaUrl(value) : value;
  };
  for (const key of ['role', 'organization', 'institution', 'bio', 'intro']) {
    if (edits[key] == null) continue;
    if (typeof edits[key] !== 'string') throw new Error(`Invalid speaker edit: ${key}`);
    speaker[key] = edits[key].trim();
  }
  if (edits.bio != null && edits.intro == null) speaker.intro = (speaker.bio.match(/[^.!?]+(?:[.!?]+|$)/g) ?? []).slice(0, 2).map((s) => s.trim()).join(' ');
  for (const key of ['photo', 'orgLogo', 'storyRevealPhoto']) if (edits[key] !== undefined) speaker[key] = media(edits[key]);
  if (edits.sealScale != null) {
    // Shrinks (or grows) the institution seal on this speaker's portraits, e.g. 0.75.
    if (typeof edits.sealScale !== 'number' || !(edits.sealScale > 0)) throw new Error('Invalid speaker edit: sealScale');
    speaker.sealScale = edits.sealScale;
  }
  if (edits.postSealScale != null) {
    // The same, on the Post format only, e.g. 0.8.
    if (typeof edits.postSealScale !== 'number' || !(edits.postSealScale > 0)) throw new Error('Invalid speaker edit: postSealScale');
    speaker.postSealScale = edits.postSealScale;
  }
  if (edits.storyPhotoTop != null) {
    // Story reveal only: shows the photo from its top edge instead of centring it.
    if (typeof edits.storyPhotoTop !== 'boolean') throw new Error('Invalid speaker edit: storyPhotoTop');
    speaker.storyPhotoTop = edits.storyPhotoTop;
  }
  if (edits.highlights != null) {
    if (!Array.isArray(edits.highlights)) throw new Error('Invalid speaker edit: highlights');
    speaker.highlights = edits.highlights;
  }
  if (edits.career != null) {
    if (!Array.isArray(edits.career)) throw new Error('Invalid speaker edit: career');
    speaker.career = edits.career.map((o) => {
      const name = (typeof o === 'string' ? o : o?.name)?.trim();
      if (!name) throw new Error('Invalid career entry in speaker edits');
      const own = typeof o === 'object' ? media(o.logo) : null;
      const role = typeof o === 'object' && typeof o.role === 'string' && o.role.trim() ? { role: o.role.trim() } : {};
      const current = typeof o.current === 'boolean' ? { current: o.current } : {};
      return { name, logo: own ?? known.get(lower(name)) ?? localLogos.get(lower(name)) ?? null, ...role, ...current };
    });
  }
  for (const [key, value] of Object.entries(edits.talk ?? {})) {
    if (key === 'keywords') {
      if (!Array.isArray(value) || value.some((k) => typeof k !== 'string' || !k.trim())) throw new Error('Invalid talk edit: keywords');
      talk.keywords = value.map((k) => k.trim());
      continue;
    }
    if (!['title', 'date', 'start', 'end', 'mode', 'abstract'].includes(key)) throw new Error(`Unknown talk edit: ${key}`);
    talk[key] = String(value).trim();
  }
  if (!speaker.name || !talk.title) throw new Error('Speaker needs a name and a talk title (edits.talk.title)');
}

/**
 * Editorial corrections to career logos (`sources.careers`, by person, in display order). Each organization takes the
 * API logo of any organization with the same name, else a local logo path from `sources.logos`, else none.
 */
function applyCareerOverrides(content, { careers = {}, logos = {} }) {
  const entries = Object.entries(careers);
  if (!entries.length) return;
  const key = (name) => name.trim().toLowerCase();
  const people = everyone(content);
  const apiLogos = new Map();
  for (const p of people) {
    for (const org of [{ name: p.institution, logo: p.orgLogo }, ...p.career]) {
      if (org.name && org.logo && !apiLogos.has(key(org.name))) apiLogos.set(key(org.name), org.logo);
    }
  }
  const localLogos = new Map(Object.entries(logos).map(([name, path]) => [key(name), path]));
  for (const [name, orgs] of entries) {
    if (!Array.isArray(orgs) || orgs.some((org) => typeof org !== 'string' || !org.trim())) throw new Error(`Invalid career override for ${name}`);
    const matches = people.filter((p) => key(p.name) === key(name));
    if (!matches.length) throw new Error(`Career override for someone not in the API: ${name}`);
    const career = orgs.map((org) => ({ name: org.trim(), logo: apiLogos.get(key(org)) ?? localLogos.get(key(org)) ?? null }));
    for (const p of matches) p.career = career;
  }
}

function mediaUrl(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') throw new Error('Invalid media URL');
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Invalid media URL protocol');
  return value;
}

function validateSpeaker(person) {
  if (!person || !Number.isSafeInteger(person.id) || person.id <= 0 ||
      typeof person.name !== 'string' || !person.name.trim() ||
      typeof person.designation !== 'string' || typeof person.description !== 'string' ||
      (person.career != null && !Array.isArray(person.career))) throw new Error('Invalid speaker in API response');
  mediaUrl(person.image);
  for (const org of [person.current_organization, ...(person.career ?? [])].filter(Boolean)) {
    if (typeof org.name !== 'string' || !org.name.trim()) throw new Error('Invalid organization in API response');
    mediaUrl(org.logo);
  }
}

function toSpeaker(raw) {
  const primary = raw.designation.split('|')[0].trim();
  const match = / @ |@| at /.exec(primary);
  const organization = (match ? primary.slice(match.index + match[0].length).trim() : '') || raw.current_organization?.name || '';
  return {
    id: raw.id,
    name: raw.name.trim(),
    role: match ? primary.slice(0, match.index).trim() : primary,
    organization,
    institution: raw.current_organization?.name ?? organization,
    orgLogo: mediaUrl(raw.current_organization?.logo),
    photo: mediaUrl(raw.image),
    career: (raw.career ?? []).filter(Boolean).map((org) => ({
      name: org.name,
      logo: mediaUrl(org.logo),
      // The API has no career roles yet; take one if it gains a field, else data/roles.json fills it in.
      ...(typeof org.role === 'string' && org.role.trim() ? { role: org.role.trim() } : {}),
    })),
    bio: raw.description.replace(/\s+/g, ' ').trim(),
  };
}
