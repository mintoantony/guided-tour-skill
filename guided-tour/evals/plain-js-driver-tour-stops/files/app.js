// Demo data only. Nothing is saved.
const MEMBERS = [
  { name: 'Ada Fictional', joined: '2021', due: 'March' },
  { name: 'Ben Example', joined: '2023', due: 'June' },
  { name: 'Cy Placeholder', joined: '2024', due: 'November' },
];
const EVENTS = {
  next: [
    { title: 'Ridge loop', day: 'Saturday 9th', places: 4 },
    { title: 'Evening lake walk', day: 'Wednesday 20th', places: 0 },
  ],
  later: [],
};

const param = new URLSearchParams(location.search).get('as');
if (param) localStorage.setItem('trailhead.role', param);
const roleSelect = document.getElementById('role');
roleSelect.value = localStorage.getItem('trailhead.role') || 'member';
const isOrganiser = () => roleSelect.value === 'organiser';

function applyRole() {
  // Organiser-only controls are removed from layout for members.
  document.querySelectorAll('.organiser-only').forEach((el) => { el.hidden = !isOrganiser(); });
}
roleSelect.addEventListener('change', () => {
  localStorage.setItem('trailhead.role', roleSelect.value);
  render();
});

function renderMembers() {
  const query = document.getElementById('search').value.toLowerCase();
  const rows = MEMBERS.filter((m) => m.name.toLowerCase().includes(query));
  document.querySelector('#members tbody').innerHTML = rows.map((m) => `
    <tr><td>${m.name}</td><td>${m.joined}</td><td>${m.due}</td>
    <td class="organiser-only"><button class="button">Renew</button> <button class="button danger">Remove</button></td></tr>`).join('');
  document.getElementById('members').hidden = rows.length === 0;
  document.getElementById('empty').hidden = rows.length !== 0;
}

function renderEvents() {
  const list = EVENTS[document.getElementById('month').value];
  document.getElementById('events').innerHTML = list.map((e) => `
    <li class="card"><h2>${e.title}</h2><p class="muted">${e.day} · ${e.places ? `${e.places} places left` : 'Full'}</p>
    <p><button class="button primary" ${e.places ? '' : 'disabled'}>Sign up</button>
    <button class="button danger organiser-only">Cancel event</button></p></li>`).join('');
  document.getElementById('empty').hidden = list.length !== 0;
}

function render() {
  if (document.body.dataset.page === 'members') renderMembers();
  else renderEvents();
  applyRole();
}

if (document.body.dataset.page === 'members') {
  const dialog = document.getElementById('invite-dialog');
  document.getElementById('search').addEventListener('input', render);
  document.getElementById('invite').addEventListener('click', () => dialog.showModal());
  document.getElementById('invite-cancel').addEventListener('click', () => dialog.close());
  document.getElementById('invite-send').addEventListener('click', () => dialog.close());
  document.getElementById('print').addEventListener('click', () => window.print());
} else {
  document.getElementById('month').addEventListener('change', render);
}
render();
