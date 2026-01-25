const fs = require('fs');
const path = require('path');

// Ensure data directory exists
const dataDir = path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const DB_PATH = path.join(dataDir, 'db.json');

// Initial Data Structure
const initialData = {
  caregivers: [],    // { id, name, email, password }
  seniors: [],       // { id, accessCode, caregiverId, name, surname, age, medicalInfo, doctor, isSOS, sosTimestamp }
  locations: []      // { user: seniorId, latitude, longitude, timestamp }
};

let store = initialData;

// Load existing data
try {
  if (fs.existsSync(DB_PATH)) {
    const fileContent = fs.readFileSync(DB_PATH, 'utf-8');
    store = JSON.parse(fileContent);
    // Migration/Fix checks
    if (!store.caregivers) store.caregivers = [];
    if (!store.seniors) store.seniors = [];
    if (!store.locations) store.locations = [];
  } else {
    fs.writeFileSync(DB_PATH, JSON.stringify(store, null, 2));
  }
} catch (e) {
  console.error("Error loading DB, using in-memory:", e);
}

const saveData = () => {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(store, null, 2));
  } catch (e) {
    console.error("Error saving DB:", e);
  }
};

// Export getter functions to ensure we always get current data
module.exports = {
  get caregivers() {
    return store.caregivers;
  },
  get seniors() {
    return store.seniors;
  },
  get locations() {
    return store.locations;
  },
  saveData
};

