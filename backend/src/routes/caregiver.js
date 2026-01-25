const express = require('express');
const jwt = require('jsonwebtoken');
const { caregivers, seniors, saveData } = require('../data/mockStore');
const crypto = require('crypto');

const router = express.Router();

// Middleware to protect routes
const protect = (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) throw new Error('Not authenticated');

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret_dev_key');
        if (decoded.role !== 'caregiver') throw new Error('Not authorized as caregiver');

        req.user = caregivers.find(c => c.id === decoded.id);
        if (!req.user) throw new Error('User not found');
        next();
    } catch (err) {
        res.status(401).json({ status: 'fail', message: err.message });
    }
};

router.use(protect);

// GET ALL SENIORS FOR CAREGIVER
router.get('/seniors', (req, res) => {
    const mySeniors = seniors.filter(s => s.caregiverId === req.user.id);
    res.status(200).json({
        status: 'success',
        data: { seniors: mySeniors }
    });
});

// ADD NEW SENIOR
router.post('/seniors', (req, res) => {
    try {
        const { name, surname, age, medicalInfo } = req.body;
        if (!name || !surname) return res.status(400).json({ status: 'fail', message: 'Name and surname are required' });
        if (age !== undefined && (isNaN(Number(age)) || Number(age) < 0 || Number(age) > 120)) {
            return res.status(400).json({ status: 'fail', message: 'Age must be a valid number (0-120)' });
        }
        
        // Generate 6 digit code
        let accessCode;
        let isUnique = false;
        while (!isUnique) {
            accessCode = Math.floor(100000 + Math.random() * 900000).toString();
            if (!seniors.find(s => s.accessCode === accessCode)) isUnique = true;
        }

        const newSenior = {
            id: crypto.randomUUID(),
            caregiverId: req.user.id,
            accessCode,
            name,
            surname,
            age,
            medicalInfo: medicalInfo || {}, // { condition, meds, doctor }
            isSOS: false,
            sosTimestamp: null,
            createdAt: new Date().toISOString()
        };

        seniors.push(newSenior);
        saveData();

        res.status(201).json({
            status: 'success',
            data: { senior: newSenior }
        });

    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
});

// DELETE SENIOR
router.delete('/seniors/:id', (req, res) => {
    const idx = seniors.findIndex(s => s.id === req.params.id && s.caregiverId === req.user.id);
    if (idx === -1) return res.status(404).json({ message: 'Senior not found' });

    seniors.splice(idx, 1);
    saveData();

    res.status(200).json({ status: 'success', message: 'Senior removed' });
});

// UPDATE SENIOR
router.put('/seniors/:id', (req, res) => {
    try {
        const senior = seniors.find(s => s.id === req.params.id && s.caregiverId === req.user.id);
        if (!senior) return res.status(404).json({ status: 'fail', message: 'Senior not found' });

        const { name, surname, age, medicalInfo } = req.body;
        if (name !== undefined && !name) return res.status(400).json({ status: 'fail', message: 'Name cannot be empty' });
        if (surname !== undefined && !surname) return res.status(400).json({ status: 'fail', message: 'Surname cannot be empty' });
        if (age !== undefined) {
            if (isNaN(Number(age)) || Number(age) < 0 || Number(age) > 120) {
                return res.status(400).json({ status: 'fail', message: 'Age must be a valid number (0-120)' });
            }
            senior.age = age;
        }
        if (medicalInfo !== undefined) {
            senior.medicalInfo = {
                condition: medicalInfo?.condition || '',
                meds: medicalInfo?.meds || '',
                doctor: medicalInfo?.doctor || ''
            };
        }
        if (name !== undefined) senior.name = name;
        if (surname !== undefined) senior.surname = surname;

        saveData();

        res.status(200).json({ status: 'success', data: { senior } });
    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
});

// ACKNOWLEDGE SOS
router.post('/seniors/:id/ack', (req, res) => {
    const senior = seniors.find(s => s.id === req.params.id && s.caregiverId === req.user.id);
    if (!senior) return res.status(404).json({ message: 'Senior not found' });

    // Assuming "ACK" means we saw it. 
    // Maybe we just want to clear the 'isSOS' flag? 
    // Or keep it but set a status to 'handled'.
    // For now, let's say it clears the active SOS state or marks it accepted.
    // The requirement says "Accept" button confirms receipt.
    
    // For now, we'll return success, frontend logic will handle the UI flow.
    // We strictly shouldn't clear isSOS if the mobile app keeps sending it.
    // Ideally mobile stops sending SOS when acknowledged? 
    // Simplified: "Accept" just makes the UI stop blinking or similar on web.
    
    // Let's toggle a flag 'sosAccepted'
    senior.sosAccepted = true;
    saveData();

    res.status(200).json({ status: 'success', data: { senior } });
});

module.exports = router;
