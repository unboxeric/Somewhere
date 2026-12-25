import { mkdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';

const models = [
    'island_tree_01',
    'island_tree_02',
    'island_tree_03',
    'fern_02'
];

const resolution = '1k';

const directory = path.resolve(
    'public',
    'models',
    'vegetation'
);

async function download(url, destination, expectedSize) {
    await mkdir(path.dirname(destination), {
        recursive: true
    });

    try {
        const existing = await stat(destination);

        if (existing.size === expectedSize) {
            console.log('Already downloaded:', path.basename(destination));
            return;
        }
    } catch {
        // The file hasn't been downloaded yet.
    }

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(
            `Download failed: ${response.status} ${url}`
        );
    }

    const data = Buffer.from(
        await response.arrayBuffer()
    );

    if (expectedSize && data.length !== expectedSize) {
        throw new Error(
            `Incomplete download: ${destination}`
        );
    }

    await writeFile(destination, data);

    const size = (data.length / 1024 / 1024).toFixed(2);

    console.log(
        `Downloaded ${path.basename(destination)} (${size} MB)`
    );
}

async function downloadModel(name) {
    console.log(`\nDownloading ${name}`);

    const response = await fetch(
        `https://api.polyhaven.com/files/${name}`,
        {
            headers: {
                'User-Agent': 'Somewhere-Terrain-Project/1.0'
            }
        }
    );

    if (!response.ok) {
        throw new Error(
            `Could not find ${name}: ${response.status}`
        );
    }

    const files = await response.json();

    const model = files.gltf?.[resolution]?.gltf;

    if (!model) {
        throw new Error(
            `No ${resolution} glTF available for ${name}`
        );
    }

    const folder = path.join(directory, name);

    await mkdir(folder, {
        recursive: true
    });

    await download(
        model.url,
        path.join(folder, 'model.gltf'),
        model.size
    );

    for (const [filename, file] of Object.entries(
        model.include ?? {}
    )) {
        const destination = path.resolve(folder, filename);

        if (!destination.startsWith(folder + path.sep)) {
            throw new Error('Invalid asset path');
        }

        await download(
            file.url,
            destination,
            file.size
        );
    }

    console.log(`Finished ${name}`);
}

let completed = 0;

for (const model of models) {
    try {
        await downloadModel(model);
        completed++;
    } catch (error) {
        console.error(error.message);
    }
}

console.log(
    `\nDownloaded ${completed}/${models.length} vegetation models`
);

if (completed !== models.length) {
    process.exitCode = 1;
}
