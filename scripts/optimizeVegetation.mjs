import { execFileSync } from 'node:child_process';
import { mkdir, stat, access } from 'node:fs/promises';
import path from 'node:path';

const models = [
    'island_tree_01',
    'island_tree_02',
    'island_tree_03',
    'fern_02'
];

const directory = path.resolve(
    'public',
    'models',
    'vegetation'
);

const optimizer = path.resolve(
    'node_modules',
    'gltfpack',
    'cli.js'
);

const treeQuality = [
    {
        name: 'high',
        ratio: 0.04,
        error: 0.03
    },
    {
        name: 'medium',
        ratio: 0.007,
        error: 0.06
    },
    {
        name: 'low',
        ratio: 0.002,
        error: 0.12
    }
];

const fernQuality = [
    {
        name: 'high',
        ratio: 1,
        error: 0.01
    },
    {
        name: 'medium',
        ratio: 0.5,
        error: 0.03
    },
    {
        name: 'low',
        ratio: 0.2,
        error: 0.06
    }
];

async function optimizeModel(name) {
    const folder = path.join(directory, name);

    const input = path.join(folder, 'model.gltf');

    const output = path.join(folder, 'optimized');

    await access(input);

    await mkdir(output, {
        recursive: true
    });

    const levels = name === 'fern_02'
        ? fernQuality
        : treeQuality;

    console.log(`\nOptimizing ${name}`);

    for (const level of levels) {
        const destination = path.join(
            output,
            `${level.name}.glb`
        );

        console.log(`\nCreating ${level.name} detail`);

        execFileSync(
            process.execPath,
            [
                optimizer,
                '-i', input,
                '-o', destination,
                '-si', String(level.ratio),
                '-se', String(level.error),
                '-sv',
                '-v'
            ],
            {
                stdio: 'inherit'
            }
        );

        const file = await stat(destination);

        const size = (
            file.size / 1024 / 1024
        ).toFixed(2);

        console.log(`${level.name}.glb — ${size} MB`);
    }
}

let completed = 0;

for (const model of models) {
    try {
        await optimizeModel(model);
        completed++;
    } catch (error) {
        console.error(`Failed to optimize ${model}`);
        console.error(error.message);
    }
}

console.log(
    `\nOptimized ${completed}/${models.length} models`
);

if (completed !== models.length) {
    process.exitCode = 1;
}
