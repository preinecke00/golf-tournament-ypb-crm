// Sample data for demo mode (?demo). Every company, person and number here is made up.
// Dates are relative to today so the demo always looks like a tournament in progress.

export function demoData() {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const id = s => 'd-' + s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const now = Date.now();

  const members = [
    ['Jordan Ellis', ['Sponsorship'], 'Board chair'], ['Priya Natarajan', ['Sponsorship', 'Golfer Experience']],
    ['Marcus Bell', ['Golfer Experience']], ['Hannah Cho', ['Raffle & Silent Auction', 'Marketing & Communications']],
    ['Devin Ortiz', ['Sponsorship']], ['Sam Whitaker', ['Volunteer & Athlete Engagement']],
    ['Lena Park', ['Raffle & Silent Auction']], ['Chris Ramsey', ['Marketing & Communications']],
    ['Taylor Brooks', ['Golfer Experience', 'Volunteer & Athlete Engagement']], ['Avery Stone', []]
  ];
  const names = members.map(m => m[0]);
  const first = ['Alex', 'Morgan', 'Casey', 'Riley', 'Jamie', 'Drew', 'Quinn', 'Reese', 'Cameron', 'Blake', 'Robin', 'Jesse'];
  const last = ['Harper', 'Lane', 'Foster', 'Grant', 'Shaw', 'Mercer', 'Holt', 'Vance', 'Reyes', 'Kim', 'Patel', 'Doyle'];
  const person = () => `${pick(first)} ${pick(last)}`;

  const sponsors = [
    ['Riverbend Dental Group', 'Cart', 'Renew'], ['Northgate Realty', 'Beverage', 'Renew'], ['Ironwood Builders', 'Birdie', 'Renew'],
    ['Bluefin Credit Union', 'Reception', 'New'], ['Harbor Point Wealth', 'Birdie', 'Renew'], ['Sycamore Physical Therapy', 'Hole', 'Renew'],
    ['Copper Kettle Brewing', 'Hole', 'Win'], ['Summit Insurance Partners', 'Hole-in-one', 'Renew'], ['Lantern Law PLLC', 'Hole', 'Renew'],
    ['Granite State Electric', 'Driving range', 'Win'], ['Maple & Main Bakery', 'Hole', 'New'], ['Oakline Logistics', 'Presenting', 'New'],
    ['Brightside Pediatrics', 'Birdie', 'Win'], ['Foundry Fitness', 'Hole', 'New'], ['Westover Auto Group', 'Swag: Gold', 'Renew'],
    ['Pinecrest Accounting', 'Birdie', 'Renew'], ['Cobalt IT Services', 'Contest', 'Win'], ['Riverside Pet Resort', 'Hole', 'New'],
    ['Keystone Mortgage', 'Bag', 'Renew'], ['Evergreen Landscaping', 'Hole', 'Win'], ['Bayview Orthopedics', 'Birdie', 'New'],
    ['Lighthouse Media', 'Swag: Silver', 'New'], ['Three Rivers Bank', 'Reception', 'Win'], ['Fieldstone Roofing', 'Hole', 'New'],
    ['Juniper Wine Bar', 'Swag: Bronze', 'Renew'], ['Cardinal HVAC', 'Birdie', 'New'], ['Meridian Health', 'Presenting', 'Win'],
    ['Saltwater Grill', 'Hole', 'Renew']
  ];
  const price = { 'Premier Partner': 5000, 'Signature Partner': 3500, 'Tournament Partner': 2000, 'Community Partner': 1500, Birdie: 1000, Hole: 500 };
  // [2027 package, named sponsorship] for each sample sponsor's past package
  const map = { Presenting: ['Premier Partner', 'Golfer Gift'], Reception: ['Premier Partner', ''], Cart: ['Premier Partner', 'Cart'], Beverage: ['Signature Partner', 'Beverage'],
    'Driving range': ['Tournament Partner', 'Driving Range'], 'Swag: Gold': ['Community Partner', 'Cooler'], 'Swag: Silver': ['Community Partner', ''], 'Swag: Bronze': ['Community Partner', 'Tee'],
    Bag: ['Community Partner', 'Bag'], 'Hole-in-one': ['Tournament Partner', 'Longest Drive'], Contest: ['Tournament Partner', 'Closest to the Pin'], Birdie: ['Birdie', ''], Hole: ['Hole', ''] };
  const pastName = { Presenting: 'Presenting', Reception: 'Reception', 'Driving range': 'Driving Range' };
  const segName = { Renew: 'Renew (last year)', Win: 'Win back', New: 'New prospect' };
  const prospects = {};
  sponsors.forEach(([co, old, seg], i) => {
    const [lvl, slot] = map[old];
    const status = seg === 'Renew' ? pick(['Committed', 'Committed', 'Received', 'In conversation', 'Contacted', 'Not started'])
      : seg === 'Win' ? pick(['Contacted', 'In conversation', 'Not started', 'Declined', 'Committed']) : pick(['Not started', 'Not started', 'Contacted', 'In conversation']);
    const yrs = seg === 'New' ? [] : seg === 'Win' ? [2022, 2023] : [2023, 2024, 2025].slice(Math.floor(rnd() * 2));
    const history = Object.fromEntries(yrs.map(y => [String(y), pastName[old] || old]));
    const p = price[lvl], committed = ['Committed', 'Received'].includes(status);
    prospects[id(co)] = {
      type: 'Sponsorship', company: co, contact: person(), ctitle: pick(['Owner', 'Marketing Director', 'Office Manager', 'VP, Community Relations', '']),
      email: '', phone: '', address: '', owner: i % 7 === 6 ? '' : names[i % 6 === 5 ? 9 : [0, 1, 4, 0, 1, 4][i % 6]], connection: rnd() < .3 ? `${pick(names)}'s ${pick(['cousin', 'neighbor', 'former coworker', 'client'])}` : '',
      seg: segName[seg].replace(' (last year)', ' (2026)'), status, level: lvl, slot, ask: p, committed: committed ? p : null,
      priority: seg === 'Renew' ? 'High' : seg === 'Win' ? (i % 2 ? 'High' : 'Medium') : ['Medium', 'Low', ''][i % 3], digital: lvl === 'Hole' && i % 3 === 0,
      history, lifetime: yrs.length * p, logo: committed && rnd() < .5, thanks: status === 'Received',
      last: status === 'Not started' ? '' : day(-Math.floor(rnd() * 20) - 1), next: status === 'Not started' || committed || status === 'Declined' ? '' : day(Math.floor(rnd() * 24) - 6),
      notes: '', item: '', basket: '', value: null, cat: '', createdAt: now, updatedAt: now - i * 3600e3
    };
  });
  const raffle = [
    ['Topspin Golf Shop', 'Raffle item', 'Golfer basket', 'Fitting session and a dozen balls', 180, 'Golf'],
    ['Little Explorers Museum', 'Raffle item', 'Family Fun basket', 'Family membership', 150, 'Experiences'],
    ['Candlelight Bistro', 'Raffle item', 'Date Night basket', '$100 gift card', 100, 'Dining'],
    ['Corner Cinema', 'Raffle item', 'Date Night basket', 'Four movie passes', 60, 'Experiences'],
    ['Lakeside Cabins', 'Silent auction', 'Vacation rental', 'Three-night lake cabin stay', 1200, 'Travel'],
    ['Green Fairway Club', 'Silent auction', 'Auction lot 3', 'Round for four with carts', 600, 'Golf'],
    ['Sprout Juice Co.', 'In-kind', '', 'Cold-pressed juice for 100 golfers', 300, 'Food & drink'],
    ['Hometown Hoagies', 'In-kind', '', 'Boxed lunches at cost', 900, 'Food & drink'],
    ['Lucky Lotto Club', 'Raffle item', 'Lucky 7 basket', 'Scratch-off bundle', 70, 'Other'],
    ['Peak Climbing Gym', 'Raffle item', 'Family Fun basket', 'Day passes for four', 90, 'Experiences'],
    ['Old Mill Spa', 'Raffle item', 'Date Night basket', 'Couples massage', 220, 'Wellness'],
    ['Augusta Pines Outfitters', 'Raffle item', 'Masters basket', 'Logo polo and hat', 140, 'Golf']
  ];
  raffle.forEach(([co, type, basket, item, value, cat], i) => {
    prospects[id(co)] = {
      type, company: co, contact: person(), ctitle: '', email: '', phone: '', address: '', owner: pick(['Hannah Cho', 'Lena Park', 'Chris Ramsey', '']),
      connection: '', seg: i % 3 ? 'Past raffle donor' : 'New prospect', status: pick(['Committed', 'Received', 'Contacted', 'Not started', 'Committed']),
      level: '', ask: null, committed: null, item, basket, value, cat, priority: value >= 500 ? 'High' : i % 2 ? 'Medium' : '', logo: false, thanks: false, last: '', next: rnd() < .4 ? day(Math.floor(rnd() * 14) - 3) : '', notes: '', createdAt: now, updatedAt: now
    };
  });

  const teams = {};
  const tnames = ['Fairway Friends', 'The Sandbaggers', 'Bogey Brigade', 'Northgate Realty', 'Grip It & Sip It', 'Par-Tee People', 'Mulligan Club', 'Ironwood Builders', 'Back Nine Crew', 'Eagle Eyes'];
  tnames.forEach((n, i) => {
    const full = i < 6, players = Array.from({ length: full ? 4 : 1 + (i % 3) }, person);
    teams[id(n)] = {
      name: n, kind: 'Paid team', sponsorId: '', owner: pick(names), status: i < 5 ? 'Paid' : i < 7 ? 'Committed' : 'Prospect', fee: 800, partee: i % 2 === 0,
      captain: players[0] || '', p2: players[1] || '', p3: players[2] || '', p4: players[3] || '', h1: full ? String(8 + i) : '', h2: '', h3: '', h4: '',
      email: '', phone: '', start: i < 5 ? `${i * 3 + 2}A` : i === 5 ? '17B' : '', next: i >= 7 ? day(i - 6) : '', notes: '', createdAt: now, updatedAt: now
    };
  });

  const C = ['Sponsorship', 'Raffle & Silent Auction', 'Marketing & Communications', 'Golfer Experience', 'Volunteer & Athlete Engagement'];
  const T = [
    ['T-001', 0, 'Sponsor strategy', 'Finalize sponsorship packages and pricing', -40, -20, 'Complete'],
    ['T-002', 0, 'Sponsor strategy', 'Confirm target list of up to five premier partners', -30, -12, 'Complete'],
    ['T-003', 0, 'Sponsor outreach', 'Send renewal emails and commitment forms', -25, -8, 'Complete'],
    ['T-004', 0, 'Sponsor outreach', 'Contact last year\'s sponsors and invite renewals', -20, 4, 'In Progress'],
    ['T-005', 0, 'Sponsor outreach', 'Assign board members to priority prospects', -22, -10, 'In Progress'],
    ['T-007', 0, 'Sponsor outreach', 'Follow up with prospects and track decisions', -5, 30, 'In Progress'],
    ['T-008', 0, 'Sponsor commitments', 'Hit the sponsor commitment target', 10, 35, 'Not Started'],
    ['T-009', 0, 'Sponsor fulfillment', 'Collect sponsor logos and recognition preferences', 5, 50, 'In Progress'],
    ['T-013', 1, 'Silent auction', 'Secure vacation rental and experience lots', -15, 9, 'In Progress'],
    ['T-014', 1, 'Raffle donations', 'Set raffle basket themes and wish lists', -30, -14, 'Complete'],
    ['T-015', 1, 'Raffle donations', 'Collect board scratch-offs for the Lucky 7 basket', -5, 12, 'Waiting'],
    ['T-016', 1, 'Raffle donations', 'Ask local businesses for raffle donations', -10, 40, 'In Progress'],
    ['T-021', 1, 'Raffle operations', 'Confirm raffle and prize rules with the parent organization', -10, -2, 'Waiting'],
    ['T-027', 2, 'Launch', 'Registration-open announcement and graphics', -30, -15, 'Complete'],
    ['T-031', 2, 'Content calendar', 'Social content calendar through tournament day', -10, 6, 'In Progress'],
    ['T-036', 2, 'Sponsor recognition', 'Proof sponsor names and logos for print', 50, 80, 'Not Started'],
    ['T-043', 3, 'Food & beverage', 'Confirm golfer count and food budget', -12, 3, 'In Progress'],
    ['T-044', 3, 'Food & beverage', 'Request boxed lunch donation or discount', -5, 10, 'Waiting'],
    ['T-049', 3, 'Golfer registration', 'Set registration process and field size', -20, -3, 'Complete'],
    ['T-051', 3, 'Golfer experience', 'Finalize swag bag contents', 15, 45, 'Not Started'],
    ['T-058', 3, 'Final preparation', 'Send final roster and count to the course', 110, 113, 'Not Started'],
    ['T-061', 4, 'Athlete engagement', 'Plan athlete-hole experience with the athletes', -3, 20, 'In Progress'],
    ['T-064', 4, 'Volunteer recruitment', 'Estimate volunteer needs by role', -8, 2, 'Not Started'],
    ['T-065', 4, 'Volunteer recruitment', 'Recruit volunteers and assign shifts', 5, 40, 'Not Started']
  ];
  const owners = [['Jordan Ellis', 'Priya Natarajan', 'Devin Ortiz'], ['Lena Park', 'Hannah Cho'], ['Chris Ramsey', 'Hannah Cho'], ['Marcus Bell', 'Priya Natarajan', 'Taylor Brooks'], ['Sam Whitaker', 'Taylor Brooks']];
  const tasks = Object.fromEntries(T.map(([tid, c, stream, title, s, d, status], i) => [tid, {
    tid, committee: C[c], stream, title, owner: i % 5 === 4 ? '' : owners[c][i % owners[c].length], owner2: i % 4 === 1 ? owners[c][(i + 1) % owners[c].length] : '', start: day(s), due: day(d), status,
    priority: i % 3 ? 'High' : 'Medium', deps: '', notes: '', createdAt: now, updatedAt: now
  }]));
  const milestones = Object.fromEntries([
    ['Registration and sponsorship launch', -14, 'Marketing & Communications'], ['Contact all returning sponsors', 7, 'Sponsorship'],
    ['Sponsor commitment target', 35, 'Sponsorship'], ['Order golfer gifts', 60, 'Golfer Experience'],
    ['Deliver raffle items', 95, 'Raffle & Silent Auction'], ['Close registration, final count to course', 113, 'Golfer Experience'],
    ['Tournament day', 120, 'All committees'], ['Thank-yous and feedback', 127, 'All committees']
  ].map(([title, d, lead], i) => [`M-${i + 1}`, { title, date: day(d), lead, phase: '', notes: '', done: d < 0 }]));

  const ago = (h) => now - h * 3600e3;
  const ev = (h, who, col, docId, label, action, changes = []) => [`seed${h}`, { at: ago(h), by: who.toLowerCase().replace(' ', '.') + '@example.com', byName: who, col, docId, label, action, changes }];
  const activity = Object.fromEntries([
    ev(0.4, 'Priya Natarajan', 'prospects', id('Bluefin Credit Union'), 'Bluefin Credit Union', 'updated', [{ f: 'status', from: 'Contacted', to: 'In conversation' }, { f: 'next', from: '', to: day(3) }]),
    ev(1.2, 'Marcus Bell', 'tasks', 'T-043', 'T-043: Confirm golfer count and food budget', 'updated', [{ f: 'status', from: 'Not Started', to: 'In Progress' }]),
    ev(2.5, 'Devin Ortiz', 'prospects', id('Copper Kettle Brewing'), 'Copper Kettle Brewing', 'updated', [{ f: 'owner', from: '', to: 'Devin Ortiz' }]),
    ev(5, 'Hannah Cho', 'prospects', id('Lakeside Cabins'), 'Lakeside Cabins', 'updated', [{ f: 'status', from: 'In conversation', to: 'Committed' }, { f: 'value', from: '900', to: '1200' }]),
    ev(26, 'Taylor Brooks', 'teams', id('Grip It & Sip It'), 'Grip It & Sip It', 'updated', [{ f: 'p3', from: '', to: 'Reese Holt' }, { f: 'p4', from: '', to: 'Cameron Kim' }]),
    ev(27, 'Jordan Ellis', 'prospects', id('Meridian Health'), 'Meridian Health', 'created'),
    ev(30, 'Lena Park', 'prospects', 'd-oldtownframing', 'Old Town Framing', 'deleted', []),
    ev(50, 'Sam Whitaker', 'tasks', 'T-061', 'T-061: Plan athlete-hole experience with the athletes', 'updated', [{ f: 'owner', from: '', to: 'Sam Whitaker' }, { f: 'status', from: 'Not Started', to: 'In Progress' }])
  ]);
  activity.seed30.before = { type: 'Raffle item', company: 'Old Town Framing', contact: 'Robin Shaw', owner: 'Lena Park', status: 'Contacted', item: 'Custom frame, $75 value', basket: 'Date Night basket', value: 75, cat: 'Other', seg: 'New prospect', createdAt: ago(200), updatedAt: ago(30) };
  const note = (k, d) => [k, { status: 'Open', committee: '', link: '', linkLabel: '', tags: [], body: '', kind: 'thread', updatedAt: now, ...d }];
  const rep = (k, parent, parentTitle, h, who, text, tags = []) => [k, { kind: 'reply', parent, parentTitle, text, tags, by: who.toLowerCase().replace(' ', '.') + '@example.com', byName: who, createdAt: ago(h), updatedAt: ago(h) }];
  const notes = Object.fromEntries([
    note('n1', { ntype: 'Question', title: 'How many hole signs can the course fit?', body: 'Two physical signs per hole, one on contest holes. @Marcus can you confirm the count with the course?', committee: 'Sponsorship', tags: ['Marcus Bell'], by: 'jordan.ellis@example.com', byName: 'Jordan Ellis', createdAt: ago(20) }),
    rep('n1r1', 'n1', 'How many hole signs can the course fit?', 6, 'Marcus Bell', 'Asked the pro shop. Waiting to hear back.'),
    note('n2', { ntype: 'Question', title: 'Price for the digital GPS ad?', body: 'Thinking $500 as an add-on for any sponsor, capped at 10.', committee: 'Sponsorship', by: 'priya.natarajan@example.com', byName: 'Priya Natarajan', createdAt: ago(48) }),
    rep('n2r1', 'n2', 'Price for the digital GPS ad?', 40, 'Devin Ortiz', 'Works for me. 50 carts seeing it is a big reach.'),
    note('n3', { ntype: 'Note', title: 'Boxed lunch vendor confirmed', body: 'Hometown Hoagies will do boxed lunches at cost.', committee: 'Golfer Experience', link: 'prospects/' + id('Hometown Hoagies'), linkLabel: 'Hometown Hoagies', status: 'Resolved', resolvedBy: 'taylor.brooks@example.com', resolvedByName: 'Taylor Brooks', resolvedAt: ago(10), by: 'taylor.brooks@example.com', byName: 'Taylor Brooks', createdAt: ago(70) })
  ]);
  return {
    activity, notes,
    prospects, teams, tasks, milestones,
    members: Object.fromEntries(members.map(([name, committees, role]) => [id(name), { name, committees, role: role || '', scratch: rnd() < .6, bottle: rnd() < .4, createdAt: now }])),
    config: {
      main: {
        title: 'Golf Tournament CRM', org: 'Charity Golf Classic (demo with sample data)', eventName: '3rd Annual', venue: 'Willow Creek Golf Club', eventDate: day(120),
        goal: 60000, teamPrice: 800, maxPlayers: 100, addonPrice: 500, parteePrice: 150, digitalPrice: 500, digitalCap: 10, winbackTarget: 6000,
        targets: { sponsor: 40000, teams: 7200, dayof: 9800, auction: 3000 }, actual: { dayof: 0, auction: 1250 },
        notes: { sponsor: 'Last year: $24,000 from 21 sponsors.', teams: 'Last year: 9 teams at $600. Now $800.', dayof: 'Last year: $8,100 day-of.', auction: 'Three lots planned.' }
      },
      committees: { list: C.map(name => ({ name, lead: { 'Golfer Experience': 'Marcus Bell', Sponsorship: 'Jordan Ellis' }[name] || '' })), coordinator: 'Jordan Ellis' }
    }
  };
}
