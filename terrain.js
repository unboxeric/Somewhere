import * as THREE from 'three';

export async function createTerrain() {
    const image = new Image();
    image.src = '/terrain/heightmap.png';

    await image.decode();

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = image.width;
    canvas.height = image.height;

    context.drawImage(image, 0, 0);

    const pixels = context.getImageData(
        0, 0,
        canvas.width,
        canvas.height
    ).data;

    const size = 80;
    const segments = 384;
    const heightScale = 0.018;

    const geometry = new THREE.PlaneGeometry(
        size,
        size,
        segments,
        segments
    );

    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;
    const colors = [];

    const sand = new THREE.Color(0xf1dba6);
    const grass = new THREE.Color(0x88bd68);
    const forest = new THREE.Color(0x508c50);
    const mountain = new THREE.Color(0x477348);
    const rock = new THREE.Color(0x888278);

    for (let i = 0; i < positions.count; i++) {
        const col = i % (segments + 1);
        const row = Math.floor(i / (segments + 1));

        const x = Math.round(
            col / segments * (image.width - 1)
        );

        const y = Math.round(
            row / segments * (image.height - 1)
        );

        const index = (y * image.width + x) * 4;

        const r = pixels[index];
        const g = pixels[index + 1];
        const b = pixels[index + 2];

        const elevation = r * 256 + g + b / 256 - 32768;

        let height = elevation * heightScale;

        if (elevation <= 0) {
            height = Math.min(height, -0.15);
        }

        positions.setY(i, height);

        let color;

        if (elevation < 12) {
            color = sand;
        } else if (elevation < 100) {
            color = grass;
        } else if (elevation < 300) {
            color = forest;
        } else if (elevation < 500) {
            color = mountain;
        } else {
            color = rock;
        }

        colors.push(color.r, color.g, color.b);
    }

    geometry.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(colors, 3)
    );

    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 1
    });

    const terrain = new THREE.Mesh(geometry, material);

    terrain.castShadow = true;
    terrain.receiveShadow = true;

    return terrain;
}