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
    for (const item of items) {
      const sub = item?.sub_event;
      if (!sub || typeof sub.name !== 'string' || !sub.name.trim() ||
          !/^\d{4}-\d{2}-\d{2}$/.test(sub.date) ||
          !/^\d{2}:\d{2}:\d{2}$/.test(sub.starting_time) ||
          !/^\d{2}:\d{2}:\d{2}$/.test(sub.ending_time) ||
          !['P', 'V'].includes(sub.venue) || typeof sub.description !== 'string') {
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
  const picks = sources.featured;
  if (!Array.isArray(picks) || !picks.length) throw new Error('data/sources.json needs a non-empty "featured" list of speakers');
  const [archive, panels, event, ...seminarLists] = await Promise.all([
    seminars(sources.speakers.eventId),
    getSessions('round-table', sources.speakers.eventId),
    getEvent(sources.speakers.eventId),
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
        mode: sub.venue === 'P' ? 'In-person' : 'Online',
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
  };
  applyCareerOverrides(content, sources);
  applyCareerRoles(content, roles);
  featured.forEach((data, i) => applySpeakerEdits(data, picks[i].edits ?? {}, sources));
  return content;
}

const everyone = ({ speakersData, featured }) =>
  [...speakersData.speakers, ...speakersData.roundTables.flatMap((table) => table.speakers), ...featured.map((f) => f.speaker)];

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
