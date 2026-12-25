export const worldSize = 80;
export const mapWidth = 18760;

export const metresPerUnit = mapWidth / worldSize;


export function toWorld(metres) {
    return metres / metresPerUnit;
}


export function toMetres(units) {
    return units * metresPerUnit;
}
