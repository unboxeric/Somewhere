import fs from 'node:fs/promises';

const zoom = 14;
const startX = 1282;
const startY = 8950;
const size = 8;
const folder = './public/terrain/tiles';

await fs.mkdir(folder, { recursive: true });

console.log('Downloading terrain...');

for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
        const x = startX + col;
        const y = startY + row;

        const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${zoom}/${x}/${y}.png`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Failed to download tile ${x}, ${y}`);
        }

        const data = await response.arrayBuffer();

        await fs.writeFile(
            `${folder}/${col}-${row}.png`,
            Buffer.from(data)
        );

        console.log(`Downloaded tile ${col}-${row}`);
    }
}

console.log('Terrain download complete!');