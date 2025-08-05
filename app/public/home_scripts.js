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
            tableBody.innerHTML = '<tr><td>Error fetching animals</td></tr>';
        }
}



document.addEventListener('DOMContentLoaded', async function() {
    const volunteerID = await checkLoginAndUpdateUserInfo();
    if (volunteerID) {  // Only fetch animals if we got a valid ID
        fetchAnimalsForUser(volunteerID);
    }
    updateCommunityTable();
});

