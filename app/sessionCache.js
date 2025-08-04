const loggedInVolunteers = new Set();

function markLoggedIn(id) {
    loggedInVolunteers.add(String(id));
}

function isLoggedIn(id) {
    return loggedInVolunteers.has(String(id));
}

function logout(id) {
    loggedInVolunteers.delete(String(id));
}

module.exports = { markLoggedIn, isLoggedIn, logout };
