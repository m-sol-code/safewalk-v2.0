const jwt = require('jsonwebtoken');
const util = require('util');
const User = require('../models/User');
const mongoose = require('mongoose');
const { users } = require('../data/mockStore');

module.exports = async (req, res, next) => {
  try {
    // 1) Getting token and check of it's there
    let token;
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        status: 'fail',
        message: 'You are not logged in! Please log in to get access.'
      });
    }

    // 2) Verification token
    const decoded = await util.promisify(jwt.verify)(token, process.env.JWT_SECRET);

    // 3) Check if user still exists
    let currentUser;
    if (mongoose.connection.readyState === 1) {
      currentUser = await User.findById(decoded.id);
    } else {
      currentUser = users.find(u => u._id.toString() === decoded.id || (u.id && u.id.toString() === decoded.id));
    }

    if (!currentUser) {
      return res.status(401).json({
        status: 'fail',
        message: 'The user belonging to this token does no longer exist.'
      });
    }

    // GRANT ACCESS TO PROTECTED ROUTE
    req.user = currentUser;
    next();
  } catch (err) {
    return res.status(401).json({
      status: 'fail',
      message: 'Invalid token'
    });
  }
};
