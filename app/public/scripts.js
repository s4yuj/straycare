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
    const loadingGifElem = document.getElementById('loadingGif');

    const response = await fetch('/check-db-connection', {
        method: "GET"
    });

    // Hide the loading GIF once the response is received.
    loadingGifElem.style.display = 'none';
    // Display the statusElem's text in the placeholder.
    statusElem.style.display = 'inline';

    response.text()
    .then((text) => {
        statusElem.textContent = text;
    })
    .catch((error) => {
        statusElem.textContent = 'connection timed out';  // Adjust error handling if required.
    });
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
                name: nameValue})
        });

        if (response.status === 200) {
            const data = await response.json();
            messageElement.textContent = data.message;
            // Redirect to home page with user ID as a query parameter
            window.location.href = `/home?user=${idValue}`;  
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

// ---------------------------------------------------------------
// Initializes the webpage functionalities.
// Add or remove event listeners based on the desired functionalities.
document.addEventListener('DOMContentLoaded', function() {
    checkDbConnection();
    document.getElementById('login-button').addEventListener("click", attemptLogin);

    console.log('resultMessage: ', document.getElementById('resultMessage'))
});

// General function to refresh the displayed table data. 
// You can invoke this after any table-modifying operation to keep consistency.
// function fetchTableData() {
//     fetchAndDisplayUsers();
// }
