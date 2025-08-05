/*
 * These functions below are for various webpage functionalities. 
 * Each function serves to process data on the frontend:
 *      - Before sending requests to the backend.
 *      - After receiving responses from the backend.
 * 
 * To tailor them to your specific needs,
 * adjust or expand these functions to match both your 
 *   backend endpoints 
 * and 
 *   HTML structure.
 * 
 */


// This function checks the database connection and updates its status on the frontend.
async function checkDbConnection() {
    const statusElem = document.getElementById('dbStatus');
    const circle = document.getElementById('dbStatusCircle');
    const loadingGif = document.getElementById('loadingGif');

    try {
        const response = await fetch('/check-db-connection');
        loadingGif.style.display = 'none';
        statusElem.style.display = 'inline';

        const text = await response.text();
        statusElem.textContent = text;

        if (text.trim().toLowerCase() === 'connected') {
            circle.style.backgroundColor = 'green';
        } else {
            circle.style.backgroundColor = 'red';
        }
    } catch (err) {
        loadingGif.style.display = 'none';
        statusElem.style.display = 'inline';
        statusElem.textContent = 'connection timed out';
        circle.style.backgroundColor = 'red';
    }
}

// Send volunteerID, name tuple to server in a POST request to '/attempt-login'
// server responds with statusCodes:
// 404: volunteerID not in table -- output "please register first"
// 401: volunteerID exists, name is incorrect -- "invalid credentials"
// 302: login successful, redirect to "/home?user={volunteerID}"
async function attemptLogin(event) {
    event.preventDefault();
    console.log('attempting login')

    const idValue = document.getElementById('login-id').value;
    const nameValue = document.getElementById('login-name').value;

    const messageElement = document.getElementById('resultMessage');

    if (!messageElement) {
        console.error('resultMessage element not found');
        return;
    }

    try {
        const response = await fetch('/attempt-login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                id: idValue,
                name: nameValue
            })
        });

        if (response.status === 200) {
            const data = await response.json();
            messageElement.textContent = data.message;
            // Redirect to home page with user ID as a query parameter
            window.location.href = `/home.html`;
        } else if (response.status === 401) {
            messageElement.textContent = "Wrong credentials, try again."
        } else if (response.status === 404) {
            messageElement.textContent = "User does not exist, register first."
        }
    } catch (err) {
        console.error("network or server error: ", err)
        messageElement.textContent = "Network error, please try again later.";
    }
}

async function showNewLocationForm(event) {
    event.preventDefault();

    const formContainer = document.getElementById('new-location-container');
    if (!formContainer) {
        console.error('new-location-container element not found');
        return;
    }

    // Clear previous input values
    document.getElementById('location-neighbourhood').value = '';
    document.getElementById('location-city').value = '';
    document.getElementById('location-province').value = '';
    document.getElementById('location-country').value = '';

    formContainer.style.display = 'block';
    document.getElementById('save-location-button').addEventListener('click', addNewLocation);
    document.getElementById('cancel-location-button').addEventListener('click', () => {
        formContainer.style.display = 'none';
        document.getElementById('location-message').style.display = 'none'; // Hide the message element
    });
}

async function populateRegisterLocations() {
    const locationSelect = document.getElementById('register-location');

    if (!locationSelect) {
        console.error('register-location element not found');
        return;
    }

    try {
        const response = await fetch('/locations/all', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (response.status === 200) {
            const locations = await response.json();
            if (locations && locations.length > 0) {
                // Clear previous options before repopulating (fix duplicate locations bug)
                locationSelect.innerHTML = '';
                const placeholder = document.createElement('option');
                placeholder.value = '';
                placeholder.disabled = true;
                placeholder.selected = true;
                placeholder.textContent = 'Select Location';
                locationSelect.appendChild(placeholder);

                locations.forEach(location => {
                    const option = document.createElement('option');
                    option.value = location.PLUSCODE;
                    option.textContent = `${location.TEXT}`;
                    locationSelect.appendChild(option);
                });
            } else {
                const option = document.createElement('option');
                option.value = '';
                option.textContent = 'No locations available';
                locationSelect.appendChild(option);
            }
        } else if (response.status === 404) {
            console.error("No locations found.");
        } else {
            console.error("Error fetching locations:", response.statusText);
        }
    } catch (error) {
        console.error("Network error while fetching locations:", error);
    }
}

async function addNewLocation(event) {
    event.preventDefault();

    const neighbourhood = document.getElementById('location-neighbourhood').value;
    const city = document.getElementById('location-city').value;
    const province = document.getElementById('location-province').value;
    const country = document.getElementById('location-country').value;

    const messageElement = document.getElementById('location-message');

    if (!neighbourhood || !city || !province || !country) {
        messageElement.textContent = "Please fill in all fields.";
        messageElement.style.display = "block";
        return;
    }

    try {
        const response = await fetch('/add-location', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                neighbourhood: neighbourhood,
                city: city,
                province: province,
                country: country
            })
        });

        if (response.status === 200) {
            messageElement.textContent = "Location added successfully!";
            messageElement.style.display = "block";
            messageElement.style.color = "green";
            populateRegisterLocations();
        } else if (response.status === 400) {
            messageElement.textContent = "Location does not exist.";
            messageElement.style.display = "block";
        } else {
            messageElement.textContent = "Error adding location, please try again.";
            messageElement.style.display = "block";
        }
    } catch (err) {
        console.error("network or server error: ", err);
        messageElement.textContent = "Network error, please try again later.";
        messageElement.style.display = "block";
    }

    // Hide the form after submission
    const formContainer = document.getElementById('new-location-container');
    if (formContainer) {
        formContainer.style.display = 'none';
    } else {
        console.error('new-location-container element not found');
    }
}

async function registerNewVolunteer(event) {
    event.preventDefault();

    const name = document.getElementById('register-name').value;
    const phone = document.getElementById('register-phone').value;
    const plusCode = document.getElementById('register-location').value;

    const response = await fetch('/add-user', {
        method: 'POST', 
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            name: name,
            phone: phone,
            plusCode: plusCode
        })
    });

    if (response.status === 200) {
        const data = await response.json();

        console.log(`User registered successfully: ${data.volunteerID}`);
        
        // attempt login after successful registration
        const loginResponse = await fetch('/attempt-login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                id: data.volunteerID,
                name: name
            })
        });

        if (loginResponse.status === 200) {
            window.location.href = '/home.html';
        } else {
            console.error('Auto-login failed after registration');
            window.location.href = '/home.html';
        }
    } else {
        const messageElement = document.getElementById('register-message');
        messageElement.style.display = 'block';
        messageElement.textContent = "Error registering user, please try again.";
        messageElement.style.color = 'red';
    }
}



// ---------------------------------------------------------------
// Initializes the webpage functionalities.
// Add or remove event listeners based on the desired functionalities.
document.addEventListener('DOMContentLoaded', function () {
    checkDbConnection();
    populateRegisterLocations();
    document.getElementById('login-button').addEventListener("click", attemptLogin);
    document.getElementById('add-location-button').addEventListener("click", showNewLocationForm);
    document.getElementById('register-button').addEventListener("click", registerNewVolunteer);

    document.getElementById('show-register').addEventListener('click', e => {
        e.preventDefault();
        document.getElementById('login-section').style.display = 'none';
        document.getElementById('register-section').style.display = 'block';
    });

    document.getElementById('show-login').addEventListener('click', e => {
        e.preventDefault();
        document.getElementById('register-section').style.display = 'none';
        document.getElementById('login-section').style.display = 'block';
    });
});

// General function to refresh the displayed table data. 
// You can invoke this after any table-modifying operation to keep consistency.
// function fetchTableData() {
//     fetchAndDisplayUsers();
// }
