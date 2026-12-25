import sharp from 'sharp';

const tileSize = 256;
const gridSize = 8;
const mapSize = tileSize * gridSize;
const tiles = [];

for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
        tiles.push({
            input: `public/terrain/tiles/${col}-${row}.png`,
            left: col * tileSize,
            top: row * tileSize
        });
    }
}

console.log('Combining terrain tiles...');

await sharp({
    create: {
        width: mapSize,
        height: mapSize,
        channels: 3,
        background: '#000000'
    }
})
    .composite(tiles)
    .png()
    .toFile('public/terrain/heightmap.png');

console.log(`Created ${mapSize}x${mapSize} heightmap!`);