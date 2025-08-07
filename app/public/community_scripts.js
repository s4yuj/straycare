document.addEventListener('DOMContentLoaded', async () => {
    const session = await fetch('/volunteer-info', { credentials: 'include' })
        .then(r => r.ok ? r.json() : null)
        .catch(() => null);

    if (!session) return window.location.href = '/login.html';

    const params = new URLSearchParams(window.location.search);
    const communityID = params.get('id');
    if (!communityID) return alert("Missing community ID");

    const community = await fetch(`/api/community/${communityID}/info`).then(r => r.json());
    document.getElementById('community-name').innerText = community.NAME;
    document.getElementById('community-description').innerText = community.DESCRIPTION;
    document.getElementById('community-location').innerText =
        `${community.CITY}, ${community.NEIGHBOURHOOD}, ${community.PROVINCE}, ${community.COUNTRY}`;

    const divisionBtn = document.getElementById('filter-division');
    const activeBtn = document.getElementById('filter-active');
    const applyBtn = document.getElementById('apply-volunteer-filters');
    const undervaxBtn = document.getElementById('filter-undervax');

    const toggleBtn = btn => btn.classList.toggle('active');

    [divisionBtn, activeBtn, undervaxBtn].forEach(btn =>
        btn?.addEventListener('click', () => {
            toggleBtn(btn);
            if (btn === undervaxBtn) loadAnimals();   // <-- refresh animals when filter toggles
        })
    );

    applyBtn?.addEventListener('click', () => {
        loadVolunteers();
    });

    document.querySelectorAll('.animal-attr, #filter-undervax').forEach(el =>
        el.addEventListener('change', () => loadAnimals())
    );

    await loadVolunteers();
    await loadAnimals();

    async function loadVolunteers() {
        const division = divisionBtn.classList.contains('active');
        const active = activeBtn.classList.contains('active');

        const res = await fetch(`/api/community/${communityID}/volunteers?division=${division}&active=${active}`);
        const data = await res.json();

        const table = document.getElementById('volunteer-table');
        table.innerHTML = `<thead><tr><th>Name</th><th>Phone</th></tr></thead>
        <tbody>
          ${data.map(v => `
            <tr>
              <td>${v.NAME}</td>
              <td>${v.PHONE}</td>
            </tr>
          `).join('')}
        </tbody>`;
    }

    async function loadAnimals() {
        const undervax = undervaxBtn?.classList.contains('active');
        const selected = [...document.querySelectorAll('.animal-attr:checked')].map(cb => cb.value);

        const res = await fetch(`/api/community/${communityID}/animals?undervax=${undervax}`);
        const data = await res.json();

        const table = document.getElementById('animal-table');
        table.innerHTML = `
        <thead><tr>${selected.map(h => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>
          ${data.map(row => `
            <tr>${selected.map(attr => `<td>${row[attr.toUpperCase()] ?? ''}</td>`).join('')}</tr>
          `).join('')}
        </tbody>`;
    }
});
