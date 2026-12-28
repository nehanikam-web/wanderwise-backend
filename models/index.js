const Destination = require('./Destination');
const Hotel = require('./Hotel');
const Restaurant = require('./Restaurant');
const Attraction = require('./Attraction');

module.exports = {
  Destination,
  Hotel,
  Restaurant,
  Attraction,
  User: require('./User'),
  Trip: require('./Trip'),
  Booking: require('./Booking'),
  Review: require('./Review'),
  Blog: require('./Blog'),
  ContactMessage: require('./ContactMessage'),
  Newsletter: require('./Newsletter'),
  Notification: require('./Notification'),
  Setting: require('./Setting'),
  placeModels: { destination: Destination, hotel: Hotel, restaurant: Restaurant, attraction: Attraction },
};
