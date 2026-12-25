import fs from 'node:fs/promises';

const textures = {
    grass: 'leafy_grass',
    rock: 'rock_face_03',
    sand: 'coast_sand_01',
    forest: 'forest_ground_04'
};

const maps = {
    diffuse: 'diff',
    normal: 'nor_gl',
    arm: 'arm'
};

const base = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k';

console.log('Starting texture downloads...');

let downloaded = 0;

for (const [name, texture] of Object.entries(textures)) {
    const folder = `./public/textures/${name}`;

    await fs.mkdir(folder, { recursive: true });

    console.log(`Downloading ${name}...`);

    for (const [type, suffix] of Object.entries(maps)) {
        const file = `${texture}_${suffix}_2k.jpg`;
        const url = `${base}/${texture}/${file}`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Failed to download ${file}: ${response.status}`);
        }

        const data = await response.arrayBuffer();

        await fs.writeFile(
            `${folder}/${type}.jpg`,
            Buffer.from(data)
        );

        downloaded++;

        console.log(`[${downloaded}/12] ${name}/${type}.jpg`);
    }
}

console.log('All textures downloaded!');