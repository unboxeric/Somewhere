import { settings } from './settings.js';

// How far you can see everything / render distance.
// The numbers live in settings.js, because the player can change them.
export const distance = {
    // Trees and ferns
    trees: settings.treeDistance,

    // Trees far away
    farTrees: settings.farTreeDistance,

    // Grass and small plants around you
    grass: settings.grassDistance,
    rocks: settings.rockDistance,

    // The rough mountain walls, instead of the smooth simple ones
    mountain: settings.mountainDistance,

    places: settings.placeDistance
};