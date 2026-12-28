// Removes references to deleted content so user pages never point at missing records.
const { User, Review, Trip, Booking, Hotel, Restaurant, Attraction } = require('../models');

module.exports = async function cascade(modelName, id) {
  await Promise.all([User.updateMany({}, { $pull: { wishlist: { item: id } } }), Review.deleteMany({ item: id })]);
  if (modelName === 'Hotel') await Booking.deleteMany({ hotel: id });
  if (modelName === 'Attraction') await Trip.updateMany({}, { $pull: { 'days.$[].attractions': id } });
  if (modelName === 'Destination') {
    await Trip.deleteMany({ destination: id });
    for (const M of [Hotel, Restaurant, Attraction]) await M.updateMany({ destination: id }, { $unset: { destination: 1 } });
  }
};
