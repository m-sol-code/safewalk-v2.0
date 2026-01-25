const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { locations, seniors, saveData } = require('../data/mockStore');

const protectSenior = (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) throw new Error('Not authenticated');

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret_dev_key');
        if (decoded.role !== 'senior') throw new Error('Not authorized as senior');

        const senior = seniors.find(s => s.id === decoded.id);
        if(!senior) throw new Error('Senior not found');
        
        req.senior = senior;
        next();
    } catch (err) {
        res.status(401).json({ status: 'fail', message: err.message });
    }
};

// Middleware to protect caregiver routes
const protectCaregiver = (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) throw new Error('Not authenticated');

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret_dev_key');
        if (decoded.role !== 'caregiver') throw new Error('Not authorized as caregiver');

        req.userId = decoded.id;
        next();
    } catch (err) {
        res.status(401).json({ status: 'fail', message: err.message });
    }
};

// GET LOCATIONS (Caregiver Access)
router.get('/', protectCaregiver, (req, res) => {
    // Return locations only for this caregiver's seniors
    const mySeniorIds = new Set(seniors.filter(s => s.caregiverId === req.userId).map(s => s.id));
    const filtered = locations.filter(loc => mySeniorIds.has((loc.user?.id || loc.user)?.toString()));
    res.status(200).json({ status: 'success', data: { locations: filtered } });
});


// POST LOCATION (From Mobile)
router.post('/', protectSenior, (req, res) => {
    try {
        const { latitude, longitude, isSOS } = req.body;
        
        const newLocation = {
            id: Date.now().toString(),
            user: req.senior.id, // Link to senior ID
            latitude,
            longitude,
            isSOS: !!isSOS,
            timestamp: new Date().toISOString()
        };

        locations.push(newLocation);
        
        // Update Senior Status in Real-Time
        req.senior.isSOS = !!isSOS;
        if (isSOS) {
             req.senior.sosTimestamp = newLocation.timestamp;
             // Only reset 'accepted' if this is a NEW alert sequence
             // But simpler to just reset it if SOS is true
             req.senior.sosAccepted = false; 
        }
        
        // Keep only last 2000 locations globally
        if(locations.length > 2000) locations.shift();

        saveData();

        res.status(201).json({
            status: 'success',
            data: { location: newLocation }
        });
    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
});

module.exports = router;
