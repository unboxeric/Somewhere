import sharp from 'sharp';

const { data, info } = await sharp('public/terrain/heightmap.png')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

const preview = Buffer.alloc(info.width * info.height * 3);

let highest = -Infinity;
let lowest = Infinity;

for (let i = 0; i < data.length; i += 3) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const elevation = r * 256 + g + b / 256 - 32768;

    highest = Math.max(highest, elevation);
    lowest = Math.min(lowest, elevation);

    let color;

    if (elevation < -30) {
        color = [32, 100, 158];
    } else if (elevation < -5) {
        color = [44, 175, 196];
    } else if (elevation < 0) {
        color = [105, 224, 209];
    } else if (elevation < 5) {
        color = [245, 220, 164];
    } else if (elevation < 100) {
        color = [124, 183, 94];
    } else if (elevation < 300) {
        color = [72, 143, 80];
    } else if (elevation < 500) {
        color = [46, 107, 66];
    } else {
        color = [116, 113, 101];
    }

    preview[i] = color[0];
    preview[i + 1] = color[1];
    preview[i + 2] = color[2];
}

await sharp(preview, {
    raw: {
        width: info.width,
        height: info.height,
        channels: 3
    }
})
    .png()
    .toFile('public/terrain/preview.png');

console.log('Terrain preview created!');
console.log('Highest point:', highest.toFixed(1), 'm');
console.log('Lowest point:', lowest.toFixed(1), 'm');