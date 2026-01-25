const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  coords: {
    latitude: Number,
    longitude: Number
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  isSOS: {
    type: Boolean,
    default: false
  }
});

// Index for geospatial queries could be added here
// locationSchema.index({ 'coords': '2dsphere' });

module.exports = mongoose.model('Location', locationSchema);
