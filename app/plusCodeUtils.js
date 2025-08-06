// Open Location Code (Plus Code) implementation based on Google's official specification
// This is a complete, accurate implementation that generates proper, reversible Plus Codes

// Attribution: Google LLC
// License: Apache License, Version 2.0

/**
 * Encode a latitude/longitude coordinate into a Plus Code
 * @param {number} lat - Latitude in decimal degrees (-90 to 90)
 * @param {number} lng - Longitude in decimal degrees (-180 to 180)
 * @param {number} codeLength - Length of the code to generate (default: 10)
 * @returns {string} Plus Code (e.g., "8FVC9G8F+6X")
 */
function encode(lat, lng, codeLength = 10) {
    const CODE_ALPHABET = '23456789CFGHJMPQRVWX';
    const ENCODING_BASE = 20;
    const LATITUDE_MAX = 90;
    const LONGITUDE_MAX = 180;
    const SEPARATOR = '+';
    const SEPARATOR_POSITION = 8;
    const PADDING_CHARACTER = '0';
    const PAIR_CODE_LENGTH = 10;
    const GRID_COLUMNS = 4;
    const GRID_ROWS = 5;
    const MIN_DIGIT_COUNT = 2;
    const MAX_DIGIT_COUNT = 15;

    // Constants for precision calculations
    const PAIR_FIRST_PLACE_VALUE = Math.pow(ENCODING_BASE, (PAIR_CODE_LENGTH / 2 - 1));
    const PAIR_PRECISION = Math.pow(ENCODING_BASE, 3);
    const GRID_CODE_LENGTH = MAX_DIGIT_COUNT - PAIR_CODE_LENGTH;
    const FINAL_LAT_PRECISION = PAIR_PRECISION * Math.pow(GRID_ROWS, GRID_CODE_LENGTH);
    const FINAL_LNG_PRECISION = PAIR_PRECISION * Math.pow(GRID_COLUMNS, GRID_CODE_LENGTH);

    // Validate and normalize inputs
    lat = Math.max(-90, Math.min(90, lat));
    lng = lng < -180 ? lng + 360 : lng >= 180 ? lng - 360 : lng;
    codeLength = Math.min(MAX_DIGIT_COUNT, Math.max(MIN_DIGIT_COUNT, codeLength));
    
    if (codeLength < PAIR_CODE_LENGTH && codeLength % 2 === 1) {
        codeLength += 1;
    }

    // Convert to integer coordinates
    let latVal = Math.floor(lat * FINAL_LAT_PRECISION);
    latVal += LATITUDE_MAX * FINAL_LAT_PRECISION;
    if (latVal < 0) {
        latVal = 0;
    } else if (latVal >= 2 * LATITUDE_MAX * FINAL_LAT_PRECISION) {
        latVal = 2 * LATITUDE_MAX * FINAL_LAT_PRECISION - 1;
    }

    let lngVal = Math.floor(lng * FINAL_LNG_PRECISION);
    lngVal += LONGITUDE_MAX * FINAL_LNG_PRECISION;
    if (lngVal < 0) {
        lngVal = (lngVal % (2 * LONGITUDE_MAX * FINAL_LNG_PRECISION)) + 2 * LONGITUDE_MAX * FINAL_LNG_PRECISION;
    } else if (lngVal >= 2 * LONGITUDE_MAX * FINAL_LNG_PRECISION) {
        lngVal = lngVal % (2 * LONGITUDE_MAX * FINAL_LNG_PRECISION);
    }

    // Build the code
    const code = new Array(MAX_DIGIT_COUNT + 1);
    code[SEPARATOR_POSITION] = SEPARATOR;

    // Compute grid part if necessary
    if (codeLength > PAIR_CODE_LENGTH) {
        for (let i = MAX_DIGIT_COUNT - PAIR_CODE_LENGTH; i >= 1; i--) {
            const latDigit = latVal % GRID_ROWS;
            const lngDigit = lngVal % GRID_COLUMNS;
            const ndx = latDigit * GRID_COLUMNS + lngDigit;
            code[SEPARATOR_POSITION + 2 + i] = CODE_ALPHABET.charAt(ndx);
            latVal = Math.floor(latVal / GRID_ROWS);
            lngVal = Math.floor(lngVal / GRID_COLUMNS);
        }
    } else {
        latVal = Math.floor(latVal / Math.pow(GRID_ROWS, GRID_CODE_LENGTH));
        lngVal = Math.floor(lngVal / Math.pow(GRID_COLUMNS, GRID_CODE_LENGTH));
    }

    // Add the pair after separator
    code[SEPARATOR_POSITION + 1] = CODE_ALPHABET.charAt(latVal % ENCODING_BASE);
    code[SEPARATOR_POSITION + 2] = CODE_ALPHABET.charAt(lngVal % ENCODING_BASE);
    latVal = Math.floor(latVal / ENCODING_BASE);
    lngVal = Math.floor(lngVal / ENCODING_BASE);

    // Compute the pair section before separator
    for (let i = PAIR_CODE_LENGTH / 2 + 1; i >= 0; i -= 2) {
        code[i] = CODE_ALPHABET.charAt(latVal % ENCODING_BASE);
        code[i + 1] = CODE_ALPHABET.charAt(lngVal % ENCODING_BASE);
        latVal = Math.floor(latVal / ENCODING_BASE);
        lngVal = Math.floor(lngVal / ENCODING_BASE);
    }

    // Return the requested section
    if (codeLength >= SEPARATOR_POSITION) {
        return code.slice(0, codeLength + 1).join('');
    }
    
    // Pad and return
    return code.slice(0, codeLength).join('') + 
           Array(SEPARATOR_POSITION - codeLength + 1).join(PADDING_CHARACTER) + SEPARATOR;
}

/**
 * Decode a Plus Code back to coordinates (for verification/testing)
 * @param {string} code - Plus Code to decode
 * @returns {object} Object with latitude/longitude bounds and center
 */
function decode(code) {
    const CODE_ALPHABET = '23456789CFGHJMPQRVWX';
    const ENCODING_BASE = 20;
    const LATITUDE_MAX = 90;
    const LONGITUDE_MAX = 180;
    const PAIR_CODE_LENGTH = 10;
    const GRID_COLUMNS = 4;
    const GRID_ROWS = 5;
    const MAX_DIGIT_COUNT = 15;
    const PAIR_FIRST_PLACE_VALUE = Math.pow(ENCODING_BASE, (PAIR_CODE_LENGTH / 2 - 1));
    const PAIR_PRECISION = Math.pow(ENCODING_BASE, 3);
    const GRID_CODE_LENGTH = MAX_DIGIT_COUNT - PAIR_CODE_LENGTH;
    const FINAL_LAT_PRECISION = PAIR_PRECISION * Math.pow(GRID_ROWS, GRID_CODE_LENGTH);
    const FINAL_LNG_PRECISION = PAIR_PRECISION * Math.pow(GRID_COLUMNS, GRID_CODE_LENGTH);

    if (!code || typeof code !== 'string') {
        throw new Error('Invalid code');
    }

    // Clean up the code
    code = code.replace('+', '').replace(/0/g, '').toUpperCase();

    // Initialize values
    let normalLat = -LATITUDE_MAX * PAIR_PRECISION;
    let normalLng = -LONGITUDE_MAX * PAIR_PRECISION;
    let gridLat = 0;
    let gridLng = 0;

    // Decode pair section
    const digits = Math.min(code.length, PAIR_CODE_LENGTH);
    let pv = PAIR_FIRST_PLACE_VALUE;
    
    for (let i = 0; i < digits; i += 2) {
        normalLat += CODE_ALPHABET.indexOf(code.charAt(i)) * pv;
        normalLng += CODE_ALPHABET.indexOf(code.charAt(i + 1)) * pv;
        if (i < digits - 2) {
            pv /= ENCODING_BASE;
        }
    }

    let latPrecision = pv / PAIR_PRECISION;
    let lngPrecision = pv / PAIR_PRECISION;

    // Decode grid section if present
    if (code.length > PAIR_CODE_LENGTH) {
        let rowpv = Math.pow(GRID_ROWS, GRID_CODE_LENGTH - 1);
        let colpv = Math.pow(GRID_COLUMNS, GRID_CODE_LENGTH - 1);
        const gridDigits = Math.min(code.length, MAX_DIGIT_COUNT);
        
        for (let i = PAIR_CODE_LENGTH; i < gridDigits; i++) {
            const digitVal = CODE_ALPHABET.indexOf(code.charAt(i));
            const row = Math.floor(digitVal / GRID_COLUMNS);
            const col = digitVal % GRID_COLUMNS;
            gridLat += row * rowpv;
            gridLng += col * colpv;
            if (i < gridDigits - 1) {
                rowpv /= GRID_ROWS;
                colpv /= GRID_COLUMNS;
            }
        }
        latPrecision = rowpv / FINAL_LAT_PRECISION;
        lngPrecision = colpv / FINAL_LNG_PRECISION;
    }

    // Combine and convert to degrees
    const lat = normalLat / PAIR_PRECISION + gridLat / FINAL_LAT_PRECISION;
    const lng = normalLng / PAIR_PRECISION + gridLng / FINAL_LNG_PRECISION;

    return {
        latitudeLo: lat,
        longitudeLo: lng,
        latitudeHi: lat + latPrecision,
        longitudeHi: lng + lngPrecision,
        latitudeCenter: lat + latPrecision / 2,
        longitudeCenter: lng + lngPrecision / 2,
        codeLength: Math.min(code.length, MAX_DIGIT_COUNT)
    };
}

/**
 * Validate if a Plus Code is properly formatted
 * @param {string} code - Plus Code to validate
 * @returns {boolean} True if valid Plus Code format
 */
function isValidPlusCode(code) {
    if (!code || typeof code !== 'string') {
        return false;
    }
    
    // Must contain separator
    if (code.indexOf('+') === -1) {
        return false;
    }
    
    // Check basic format with regex
    const plusCodeRegex = /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]*$/i;
    return plusCodeRegex.test(code);
}

module.exports = {
    encode,
    decode,
    isValidPlusCode
};
