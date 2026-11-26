import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { loadWssContent } from './wss-api.mjs';

test('loads API data in memory, keeps remote images, and rejects invalid responses', async (t) => {
  const photo = 'https://media.example/speaker.jpg?Signature=signed&Expires=123';
  const logo = 'https://media.example/lab.svg?Signature=signed';
  const person = {
    id: 1, name: 'Test Speaker', designation: 'Researcher @ Research Lab',
    description: 'API biography. Second sentence.', image: photo,
    current_organization: { name: 'Lab', logo }, career: [{ name: 'Lab', logo }],
  };
  const session = {
    sub_event: { name: 'API Talk', date: '2025-04-10', starting_time: '09:00:00', ending_time: '10:00:00', venue: 'V', description: 'API abstract' },
    speaker: person,
  };
  let seminars = [session];
  let status = 200;
  let seminarRequests = 0;
  let events = [{ id: 10, order: 10, starting_date: '2025-04-10', ending_date: '2025-04-11' }];
  const server = createServer((req, res) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    if (req.url === '/api/seminar/10/') {
      seminarRequests++;
      res.end(JSON.stringify(seminars));
    } else if (req.url === '/api/round-table/10/') {
      res.end(JSON.stringify([{ sub_event: session.sub_event, speakers: [person] }]));
    } else if (req.url === '/api/event/') {
      res.end(JSON.stringify(events));
    } else {
      assert.fail(`Unexpected request: ${req.url}`);
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const sources = {
    apiBase: `http://127.0.0.1:${server.address().port}/api`,
    speakers: { eventId: 10 }, featured: [{ eventId: 10, name: 'Test Speaker' }],
  };
  const content = await loadWssContent(sources);
  assert.equal(seminarRequests, 1);
  assert.deepEqual(content.speakersData.event, { id: 10, order: 10, startDate: '2025-04-10', endDate: '2025-04-11' });
  assert.equal(content.speakersData.speakers[0].photo, photo);
  assert.equal(content.speakersData.speakers[0].organization, 'Research Lab');
  assert.equal(content.speakersData.speakers[0].institution, 'Lab');
  assert.equal(content.speakersData.roundTables[0].speakers[0].orgLogo, logo);
  assert.equal(content.featured[0].speaker.career[0].logo, logo);
  assert.equal(content.speakersData.speakers[0].career[0].logo, logo);
  assert.equal(content.speakersData.roundTables[0].speakers[0].career[0].logo, logo);
  assert.equal(content.featured[0].speaker.intro, 'API biography. Second sentence.');
  assert.equal(content.featured[0].talk.date, '2025-04-10');
  assert.equal(content.featured[0].talk.mode, 'Online');
  assert.equal(content.featured[0].talk.abstract, 'API abstract');
  assert.equal(content.featured[0].talk.dateLabel, undefined);
  assert.equal(content.featured[0].slug, 'test-speaker');
  const two = await loadWssContent({ ...sources, featured: [...sources.featured, { manual: true, name: 'Zoë Ng', edits: { talk: { title: 'Manual talk' } } }] });
  assert.deepEqual(two.featured.map((f) => f.slug), ['test-speaker', 'zoe-ng']);
  assert.equal(two.featured[1].talk.title, 'Manual talk');
  assert.equal(two.featured[0].talk.title, content.featured[0].talk.title);
  await assert.rejects(loadWssContent({ ...sources, featured: [...sources.featured, { eventId: 10, name: 'test speaker' }] }), /listed twice/);
  await assert.rejects(loadWssContent({ ...sources, featured: [] }), /non-empty "featured"/);

  const corrected = await loadWssContent({ ...sources, careers: { 'test speaker': ['Startup', 'lab'] }, logos: { Startup: 'brand/orgs/startup.svg' } });
  for (const p of [corrected.speakersData.speakers[0], corrected.speakersData.roundTables[0].speakers[0], corrected.featured[0].speaker]) {
    assert.deepEqual(p.career, [{ name: 'Startup', logo: 'brand/orgs/startup.svg' }, { name: 'lab', logo }]);
  }
  await assert.rejects(loadWssContent({ ...sources, careers: { Nobody: ['Lab'] } }), /not in the API: Nobody/);

  const roles = { $comment: 'ignored', 'test speaker': { lab: { role: 'Intern', source: 'https://lab.example/people' } } };
  const withRoles = await loadWssContent(sources, { roles });
  for (const p of [withRoles.speakersData.speakers[0], withRoles.speakersData.roundTables[0].speakers[0], withRoles.featured[0].speaker]) {
    assert.deepEqual(p.career, [{ name: 'Lab', logo, role: 'Intern' }]);
  }
  await assert.rejects(loadWssContent(sources, { roles: { Nobody: { Lab: { role: 'Intern', source: 'x' } } } }), /not in the API: Nobody/);
  await assert.rejects(loadWssContent(sources, { roles: { 'Test Speaker': { Elsewhere: { role: 'Intern', source: 'x' } } } }), /not in their career/);
  await assert.rejects(loadWssContent(sources, { roles: { 'Test Speaker': { Lab: { role: 'Intern' } } } }), /needs a role and a source/);
  seminars = [{ ...session, speaker: { ...person, career: [{ name: 'Lab', logo, role: 'API role' }] } }];
  assert.equal((await loadWssContent(sources, { roles })).featured[0].speaker.career[0].role, 'API role');
  seminars = [session];

  seminars = [{ ...session, sub_event: { ...session.sub_event, name: 'Updated API talk' } }];
  assert.equal((await loadWssContent(sources)).featured[0].talk.title, 'Updated API talk');
  for (const invalid of [{ detail: 'Unexpected shape' }, [{}], []]) {
    seminars = invalid;
    await assert.rejects(loadWssContent(sources));
  }
  seminars = [session];
  events = [];
  await assert.rejects(loadWssContent(sources), /Invalid or missing event/);
  events = [{ id: 10, order: 10, starting_date: '2025-04-10', ending_date: '2025-04-11' }];
  await assert.rejects(loadWssContent({ ...sources, featured: [{ eventId: 10, name: 'Missing Speaker' }] }), /No seminar/);
  seminars = [{ ...session, speaker: { ...person, image: 'javascript:alert(1)' } }];
  await assert.rejects(loadWssContent(sources), /media URL protocol/);
  status = 503;
  await assert.rejects(loadWssContent(sources), /HTTP 503/);
});
