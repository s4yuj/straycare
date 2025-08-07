// Populate volunteer info
// this function ideally should be split into two functions
async function checkLoginAndUpdateUserInfo() {
    const res = await fetch('/volunteer-info');
    const infoElem = document.getElementById('volunteer-info');

    if (res.status !== 200) {
    infoElem.innerHTML = 'You are not logged in. Please <a href="/login.html">log in</a> first.';
    return;
    }

    const data = await res.json();
    infoElem.innerText = `Hey ${data.name}, your ID is ${data.id}.`;

    return data.id;
}

// makes a get request to '/animals/user={volunteerID}' to get all animals 
// that are in the user's locations
async function fetchAnimalsForUser(volunteerID) {
    try {
        const response = await fetch(`/animals?user=${volunteerID}`);

        if (!response.ok) {
            tableBody.innerHTML = '<tr><td>Failed to connect to database</td></tr>';
            return;
        }

        const animals = await response.json();
        if (animals.length === 0) {
            tableBody.innerHTML = '<tr><td>No animals found nearby</td></tr>';
            return;

        }

        const animalsTable = document.getElementById('animals-table-body');
        animalsTable.innerHTML = animals.map(animal => `
            <tr>
            <td style="font-size: 2em;">${animal.ANIMALTYPE === 'Dog' ? '🐶' : '🐱'}</td>
            <td>
                <a href="/animal.html?id=${animal.ANIMALID}">
                ${animal.NAME}
                </a>
            </td>
            <td>${animal.LOCATION}</td>
            <td>${animal.LASTFED}</td>
            </tr>
        `).join('');
        } catch (error) {
            console.error('Error fetching animals:', error);
            const tableBody = document.getElementById('animals-table').querySelector('tbody');
            tableBody.innerHTML = '<tr><td>No animals found near you.</td></tr>';
        }
}

async function submitNewAnimal(event) {
    event.preventDefault();
    
    const animalType = document.querySelector('input[name="animal-type"]:checked')?.value;
    const animalName = document.getElementById('animal-name').value;
    const animalLocation = document.getElementById('animal-location').value;
    const animalBreed = document.getElementById('animal-breed').value;
    const animalSex = document.getElementById('animal-sex').value;
    const animalAge = document.getElementById('animal-age').value;

    const messageElement = document.getElementById('add-animal-message');

    const animalData = {
        animalType: animalType,
        name: animalName,
        plusCode: animalLocation,
        breed: animalBreed,
        sex: animalSex,
        age: animalAge,
    };

    if (!animalType || !animalName || !animalLocation || !animalBreed || !animalSex || !animalAge ) {
        messageElement.textContent = 'Please fill in all fields.';
        messageElement.style.display = 'block';
        return;
    }

    try {
        const response = await fetch('/add-animal', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(animalData)
        });

        if (response.status === 200) {
            messageElement.textContent = 'Animal added successfully!';

            // Clear the form fields
            document.querySelector('input[name="animal-type"]:checked').checked = false;
            document.getElementById('animal-name').value = '';
            document.getElementById('animal-location').selectedIndex = 0; // reset to first option
            document.getElementById('animal-breed').value = '';
            document.getElementById('animal-sex').selectedIndex = 0; // reset to first option
            document.getElementById('animal-age').value = '';
            
            hideAddAnimalForm();
            fetchAnimalsForUser(await checkLoginAndUpdateUserInfo());
        } else if (response.status === 400) {
            messageElement.textContent = 'Invalid input. Please check your data.';
        } else {
            messageElement.textContent = 'Failed to add animal. Please try again later.';
        }
    } catch (error) {
        console.error('Error adding animal:', error);
        messageElement.textContent = 'Network error. Please try again later.';
    }
}


function hideAddAnimalForm() {
    const formContainer = document.getElementById('add-animal-form');
    formContainer.style.display = 'none';
    const addButton = document.getElementById('add-animal-btn');
    addButton.style.display = 'inline-block';

    const messageElement = document.getElementById('add-animal-message');
    messageElement.style.display = 'none';
    messageElement.textContent = '';
}

async function getUserLocations() {
    // TODO: update this with getting volunteerID from cookies
    const volunteerID = await checkLoginAndUpdateUserInfo();

    if (!volunteerID) {
        console.error('No volunteer ID found in cookies');
        return [];
    }

    try {
        const response = await fetch(`/locations?user=${volunteerID}`);
        if (!response.ok) {
            throw new Error('Failed to fetch locations');
        }
        const locations = await response.json();
        return locations;
    } catch (error) {
        console.error('Error fetching user locations:', error);
        return [];
    }
}


async function showAddAnimalForm() {
    const formContainer = document.getElementById('add-animal-form');
    formContainer.style.display = 'block';
    const addButton = document.getElementById('add-animal-btn');
    addButton.style.display = 'none';

    const closeButton = document.getElementById('cancel-animal-btn');
    closeButton.addEventListener('click', hideAddAnimalForm);

    const submitButton = document.getElementById('submit-animal-btn');
    submitButton.addEventListener('click', submitNewAnimal);

    const locationSelect = document.getElementById('animal-location');

    const locations = await getUserLocations();
    if (locations.length === 0) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = 'No locations available';
        locationSelect.appendChild(option);
    } else {
        locations.forEach(location => {
            const option = document.createElement('option');
            option.value = location.PLUSCODE;
            option.textContent = location.TEXT;
            locationSelect.appendChild(option);
        });
    }
}

async function showCommunityTable(communities) {
    const tableBody = document.getElementById('community-table-body');
    tableBody.innerHTML = ''; // Clear existing rows

    if (communities.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="3">No communities found</td></tr>';
        return;
    }

    communities.forEach(community => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${community.NAME}</td>
            <td>${community.LOCATION}</td>
            <td>${community.MEMBERSCOUNT}</td>
        `;
        tableBody.appendChild(row);
    });
}

document.addEventListener('DOMContentLoaded', async function() {
    const volunteerID = await checkLoginAndUpdateUserInfo();
    if (volunteerID) {  // Only fetch data if we got a valid ID
        fetchAnimalsForUser(volunteerID);
        fetchCommunitiesForUser(volunteerID);
        document.getElementById('sort-select').addEventListener('change', () => {
            currentSortMode = document.getElementById('sort-select').value;
            fetchCommunitiesForUser(volunteerID);
        });
    }
    document.getElementById('add-animal-btn').addEventListener('click', showAddAnimalForm);

    document.getElementById('logout-btn').addEventListener('click', async () => {
        await fetch('/logout', { method: 'POST' });
        window.location.replace('/login.html');
    });    
});

async function fetchCommunitiesForUser(volunteerID) {
    try {
        const response = await fetch(`/communities?user=${volunteerID}`);
        const tableBody = document.getElementById('community-table-body');

        if (!response.ok) {
            tableBody.innerHTML = '<tr><td colspan="5">Failed to load communities.</td></tr>';
            return;
        }

        let communities = await response.json();

        if (communities.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5">No communities found near you.</td></tr>';
            return;
        }

        const sortSelect = document.getElementById('sort-select');
        const sortBy = sortSelect.value;

        if (sortBy === 'activity') {
            communities.sort((a, b) => b.ACTIVITY - a.ACTIVITY);
        } else if (sortBy === 'members') {
            communities.sort((a, b) => b.MEMBERSCOUNT - a.MEMBERSCOUNT);
        }

        tableBody.innerHTML = '';
        for (const c of communities) {
            const row = document.createElement('tr');

            const nameCell = document.createElement('td');
            nameCell.innerHTML = `<a href="/community.html?id=${c.COMMUNITYID}">${c.NAME}</a>`;

            const descCell = document.createElement('td');
            descCell.textContent = c.DESCRIPTION || '—';

            const memberCountCell = document.createElement('td');
            memberCountCell.textContent = c.MEMBERSCOUNT ?? '?';

            const activityCell = document.createElement('td');
            activityCell.textContent = c.ACTIVITY ?? '0';

            const statusCell = document.createElement('td');
            const statusBtn = document.createElement('button');
            statusBtn.textContent = c.ISMEMBER ? 'Leave' : 'Join';
            statusBtn.style.backgroundColor = c.ISMEMBER ? 'darkred' : 'seagreen';
            statusBtn.style.color = 'white';

            statusBtn.addEventListener('click', async () => {
                const endpoint = c.ISMEMBER ? '/leave-community' : '/join-community';
                const result = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ communityID: c.COMMUNITYID })
                });

                if (result.ok) {
                    fetchCommunitiesForUser(volunteerID);
                } else {
                    alert('Operation failed.');
                }
            });

            statusCell.appendChild(statusBtn);

            row.appendChild(nameCell);
            row.appendChild(descCell);
            row.appendChild(memberCountCell);
            row.appendChild(activityCell);
            row.appendChild(statusCell);
            tableBody.appendChild(row);
        }
    } catch (error) {
        console.error('Error fetching communities:', error);
        const tableBody = document.getElementById('community-table-body');
        tableBody.innerHTML = '<tr><td colspan="5">Error loading communities.</td></tr>';
    }
}
