const { ObjectId } = require('mongodb')
const { getCollection } = require('./db')

// Notes and events can belong to a pet - a user may only attach them to their own pets
async function isOwnPet (petid, userId) {
  if (!ObjectId.isValid(petid)) {
    return false
  }
  const pets = await getCollection('pets')
  return !!(await pets.findOne({ _id: new ObjectId(petid), 'pet.userid': userId }, { projection: { _id: 1 } }))
}

module.exports = { isOwnPet }
