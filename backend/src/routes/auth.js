const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs'); 
const { caregivers, seniors, saveData } = require('../data/mockStore');
const crypto = require('crypto');

const router = express.Router();

const signToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'secret_dev_key', {
    expiresIn: '90d'
  });
};

const createSendToken = (user, statusCode, res, role) => {
  const token = signToken(user.id || user._id, role);
  // remove sensitive data
  const safeUser = { ...user, password: undefined };
  
  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user: safeUser,
      role
    }
  });
};

// CAREGIVER REGISTRATION
router.post('/caregivers/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    // Check if exists
    if (caregivers.find(c => c.email === email)) {
        return res.status(400).json({ message: 'Email already in use' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const newCaregiver = {
        id: crypto.randomUUID(),
        name,
        email,
        password: hashedPassword
    };

    caregivers.push(newCaregiver);
    saveData();

    createSendToken(newCaregiver, 201, res, 'caregiver');
  } catch (err) {
    res.status(400).json({ status: 'fail', message: err.message });
  }
});

// CAREGIVER LOGIN
router.post('/caregivers/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) return res.status(400).json({ message: 'Provide email and password' });

        const caregiver = caregivers.find(c => c.email === email);
        if (!caregiver || !(await bcrypt.compare(password, caregiver.password))) {
             return res.status(401).json({ message: 'Incorrect email or password' });
        }

        createSendToken(caregiver, 200, res, 'caregiver');
    } catch (err) {
        res.status(400).json({ status: 'fail', message: err.message });
    }
});

// SENIOR LOGIN (BY CODE)
router.post('/seniors/auth', async (req, res) => {
    try {
        const { accessCode } = req.body;
        if (!accessCode) return res.status(400).json({ message: 'Code required' });

        // Force string comparison just in case
        const senior = seniors.find(s => String(s.accessCode) === String(accessCode));
        
        if(!senior) {
            return res.status(401).json({ message: 'Invalid access code' });
        }

        // Find Caregiver name for display
        const caregiver = caregivers.find(c => c.id === senior.caregiverId);
        const caregiverName = caregiver ? caregiver.name : 'Unknown';

        // Generate token
        const token = signToken(senior.id, 'senior');
        
        res.status(200).json({
            status: 'success',
            token,
            data: {
                senior: {
                    ...senior,
                    caregiverName
                }
            }
        });

    } catch (err) {
        console.error('Senior auth error:', err);
        res.status(400).json({ status: 'fail', message: err.message });
    }
});

module.exports = router;
