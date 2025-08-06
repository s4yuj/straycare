document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);
    const animalID = params.get('id');
    const container = document.getElementById('animal-details');

    if (!animalID) {
        container.innerText = "Animal ID missing in URL.";
        return;
    }

    try {
        const res = await fetch(`/animal/${animalID}`);
        if (res.status === 401) {
            container.innerHTML = "Please <a href='/login.html'>log in</a> to view this page.";
            return;
        } else if (res.status === 403) {
            container.innerText = "You are not authorized to view this animal.";
            return;
        }

        const animal = await res.json();

        container.innerHTML = `
        <h2>${animal.NAME} (${animal.ANIMALTYPE})</h2>
        <p><strong>Location:</strong> ${animal.LOCATION}</p>
        <p><strong>Last Fed:</strong> ${animal.LASTFED}</p>
      `;
    } catch (err) {
        console.error(err);
        container.innerText = "Error fetching animal data.";
    }
});
document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);
    const animalID = params.get('id');

    if (!animalID) {
        document.body.innerHTML = "<h2>Animal ID missing in URL.</h2>";
        return;
    }

    try {
        const res = await fetch(`/animal/${animalID}`);
        if (res.status === 401) {
            document.body.innerHTML = "Please <a href='/login.html'>log in</a> to view this page.";
            return;
        } else if (res.status === 403) {
            document.body.innerHTML = "You are not authorized to view this animal.";
            return;
        } else if (res.status === 404) {
            document.body.innerHTML = "Animal not found.";
            return;
        }

        const animal = await res.json();

        document.getElementById('animal-name').textContent = `${animal.NAME} ${animal.ANIMALTYPE === 'Dog' ? '🐶' : '🐱'}`;

        document.getElementById('type').textContent = animal.ANIMALTYPE;
        document.getElementById('breed').textContent = animal.BREED || '—';
        document.getElementById('description').textContent = animal.DESCRIPTION || '';
        document.getElementById('age').textContent = animal.AGE ?? '—';
        document.getElementById('sex').textContent = animal.SEX === 'M' ? 'Male' : 'Female';
        document.getElementById('location').textContent = animal.LOCATION || '—';
        document.getElementById('last-fed').textContent = animal.LASTFED || '—';
        document.getElementById('last-fed-by').textContent = animal.LASTFEDBY || '—';

        if (animal.ANIMALTYPE === 'Dog') {
            document.getElementById('dog-extra').style.display = 'list-item';
            document.getElementById('cat-extra').style.display = 'none';
            document.getElementById('trained').textContent = animal.ISTRAINED === 'Y' ? 'Yes' : 'No';
        } else {
            document.getElementById('dog-extra').style.display = 'none';
            document.getElementById('cat-extra').style.display = 'list-item';
            document.getElementById('declawed').textContent = animal.ISDECLAWED === 'Y' ? 'Yes' : 'No';
            document.getElementById('eartipped').textContent = animal.ISEARTIPPED === 'Y' ? 'Yes' : 'No';
        }

    } catch (err) {
        console.error(err);
        document.body.innerHTML = "<h2>Error loading animal profile.</h2>";
    }

    await loadFeedingHistory(animalID);
    await loadVaccinationRecords(animalID);

});

/* ========= Edit-modal wiring ========= */
const overlay = document.getElementById('edit-modal-overlay');
const editBtn = document.getElementById('edit-animal-btn');
const cancelBtn = document.getElementById('cancel-edit-btn');
const form = document.getElementById('edit-animal-form');

const ageInput = document.getElementById('edit-age');
const sexSelect = document.getElementById('edit-sex');
const descInput = document.getElementById('edit-description');

const trainedWrap = document.getElementById('edit-trained-wrapper');
const radioYes = document.getElementById('trained-yes');
const radioNo = document.getElementById('trained-no');

editBtn.addEventListener('click', () => {
    overlay.style.display = 'flex';

    ageInput.value = document.getElementById('age').textContent.trim();
    sexSelect.value = document.getElementById('sex').textContent === 'Male' ? 'M' : 'F';
    descInput.value = document.getElementById('description').textContent.trim();

    const isDog = document.getElementById('type').textContent === 'Dog';
    if (isDog) {
        trainedWrap.style.opacity = '1';
        radioYes.disabled = radioNo.disabled = false;
        const trainedRaw = document.getElementById('trained')?.textContent.trim();
        if (trainedRaw === 'Yes') {
            radioYes.checked = true;
        } else if (trainedRaw === 'No') {
            radioNo.checked = true;
        }
    } else {
        trainedWrap.style.opacity = '0.4';
        radioYes.disabled = radioNo.disabled = true;
        radioYes.checked = radioNo.checked = false;
    }
});

cancelBtn.addEventListener('click', () => {
    overlay.style.display = 'none';
});

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = new URLSearchParams(window.location.search).get('id');

    const payload = {
        age: parseInt(ageInput.value, 10),
        sex: sexSelect.value,
        description: descInput.value.trim(),
        trained: radioYes.checked ? 'Y' : 'N'
    };

    const res = await fetch(`/animal/${id}/edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (res.ok) {
        overlay.style.display = 'none';
        window.location.reload();
    } else {
        const msg = await res.json();
        alert('Error: ' + msg.message);
    }
});

async function loadFeedingHistory(animalID) {
    const tableBody = document.getElementById('feeding-table-body');
    try {
        const res = await fetch(`/animal/${animalID}/feed-history`);
        if (!res.ok) throw new Error('Failed to fetch feeding history');
        const history = await res.json();

        if (history.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="3">No feeding events found.</td></tr>`;
            return;
        }

        tableBody.innerHTML = '';
        for (const entry of history) {
            const row = document.createElement('tr');

            const dateCell = document.createElement('td');
            const date = new Date(entry.EVENTDATE);
            dateCell.textContent = date.toLocaleDateString('en-US');

            const volunteerCell = document.createElement('td');
            volunteerCell.textContent = entry.VOLUNTEER;

            const notesCell = document.createElement('td');
            notesCell.textContent = entry.NOTES || '—';

            row.appendChild(dateCell);
            row.appendChild(volunteerCell);
            row.appendChild(notesCell);

            tableBody.appendChild(row);
        }
    } catch (err) {
        console.error('Error loading feeding history:', err);
        tableBody.innerHTML = `<tr><td colspan="3">Error loading feeding history.</td></tr>`;
    }
}

async function loadVaccinationRecords(animalID) {
    const tableBody = document.getElementById('vaccination-table-body');
    try {
        const res = await fetch(`/animal/${animalID}/vaccination-records`);
        if (!res.ok) throw new Error('Failed to fetch vaccination records');
        const records = await res.json();

        if (records.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="5">No vaccination records found.</td></tr>`;
            return;
        }

        tableBody.innerHTML = '';
        for (const record of records) {
            const row = document.createElement('tr');

            const vaccineCell = document.createElement('td');
            vaccineCell.textContent = record.VACCINE;

            const protectsCell = document.createElement('td');
            protectsCell.textContent = record.PROTECTSAGAINST;

            const doseCell = document.createElement('td');
            doseCell.textContent = record.DOSAGE;

            const vetCell = document.createElement('td');
            vetCell.textContent = record.VET;

            const dateCell = document.createElement('td');
            const date = new Date(record.DATEGIVEN);
            dateCell.textContent = date.toLocaleDateString('en-US');

            row.appendChild(vaccineCell);
            row.appendChild(protectsCell);
            row.appendChild(doseCell);
            row.appendChild(vetCell);
            row.appendChild(dateCell);

            tableBody.appendChild(row);
        }
    } catch (err) {
        console.error('Error loading vaccination records:', err);
        tableBody.innerHTML = `<tr><td colspan="5">Error loading vaccination records.</td></tr>`;
    }
}


/* ========= Vaccination Modal wiring ========= */
const vaccineOverlay = document.getElementById('vaccine-modal-overlay');
const vaccineBtn = document.getElementById('add-vaccine-btn');
const cancelVaccineBtn = document.getElementById('cancel-vaccine-btn');
const vaccineForm = document.getElementById('vaccine-form');

const vaccineSelect = document.getElementById('vaccine-select');
const vetSelect = document.getElementById('vet-select');

vaccineBtn.addEventListener('click', async () => {
    vaccineOverlay.style.display = 'flex';
    await populateDropdowns();
});

cancelVaccineBtn.addEventListener('click', () => {
    vaccineOverlay.style.display = 'none';
});

vaccineForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const animalID = new URLSearchParams(window.location.search).get('id');

    const payload = {
        vaccineID: vaccineSelect.value,
        vetID: vetSelect.value
    };

    const res = await fetch(`/animal/${animalID}/add-vaccine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (res.ok) {
        vaccineOverlay.style.display = 'none';
        window.location.reload();
    } else {
        const msg = await res.json();
        alert('Error: ' + msg.message);
    }
});

async function populateDropdowns() {
    // Fetch vaccines
    const vacRes = await fetch('/vaccines');
    const vacs = await vacRes.json();
    vaccineSelect.innerHTML = '<option value="">Select vaccine</option>';
    for (const v of vacs) {
        const opt = document.createElement('option');
        opt.value = v.VACCINEID;
        opt.textContent = v.NAME;
        vaccineSelect.appendChild(opt);
    }

    // Fetch vets
    const vetRes = await fetch('/vets');
    const vets = await vetRes.json();
    vetSelect.innerHTML = '<option value="">Select vet</option>';
    for (const v of vets) {
        const opt = document.createElement('option');
        opt.value = v.VETID;
        opt.textContent = v.NAME;
        vetSelect.appendChild(opt);
    }
}

/* ========= Feeding Modal wiring ========= */
const feedingOverlay = document.getElementById('feeding-modal-overlay');
const feedingBtn = document.getElementById('add-feeding-btn');
const cancelFeedingBtn = document.getElementById('cancel-feeding-btn');
const feedingForm = document.getElementById('feeding-form');

const feedingAnimalName = document.getElementById('feeding-animal-name');
const feedingDate = document.getElementById('feeding-date');
const feedingNotes = document.getElementById('feeding-notes');

feedingBtn.addEventListener('click', () => {
    feedingOverlay.style.display = 'flex';

    const nameText = document.getElementById('animal-name').textContent.trim();
    feedingAnimalName.value = nameText;

    const today = new Date();
    feedingDate.value = today.toLocaleDateString('en-US');
});

cancelFeedingBtn.addEventListener('click', () => {
    feedingOverlay.style.display = 'none';
});

feedingForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const animalID = new URLSearchParams(window.location.search).get('id');
    const notes = feedingNotes.value.trim();

    const payload = { notes };

    const res = await fetch(`/animal/${animalID}/add-feeding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (res.ok) {
        feedingOverlay.style.display = 'none';
        window.location.reload();
    } else {
        const msg = await res.json();
        alert('Error: ' + msg.message);
    }
});