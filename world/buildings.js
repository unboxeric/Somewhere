import * as THREE from 'three';

const basalt = 0x6a5c4c;
const coral = 0xa8977a;
const grey = 0x958c7b;
const timber = 0x6d5239;
const bamboo = 0x9c8350;
const straw = 0x8f7444;
const steel = 0x6f706c;
const circle = Math.PI * 2;

const spiral = Array.from({ length: 26 }, (_, i) => {
    const angle = i * 0.5;
    const size = 0.08 + i * 0.034;
    return [Math.cos(angle) * size, Math.sin(angle) * size];
});
const ring = (x, y, size, points = 14) =>
    Array.from({ length: points + 1 }, (_, i) => [
        x + Math.cos(i / points * circle) * size,
        y + Math.sin(i / points * circle) * size
    ]);
const carvings = {
    turtle: [
        ring(0, 0, 0.5), ring(0, 0.68, 0.16, 8), ring(0, 0, 0.2, 6),
        [[0.36, 0.36], [0.72, 0.62], [0.88, 0.4]],
        [[-0.36, 0.36], [-0.72, 0.62], [-0.88, 0.4]],
        [[0.36, -0.36], [0.6, -0.74]], [[-0.36, -0.36], [-0.6, -0.74]],
        [[0, -0.5], [0, -0.72]]
    ],
    sun: [
        ring(0, 0, 0.36), ring(0, 0, 0.12, 7),
        ...Array.from({ length: 10 }, (_, i) => {
            const a = i / 10 * circle;
            return [0.5, 0.86].map((r) => [Math.cos(a) * r, Math.sin(a) * r]);
        })
    ],
    canoe: [
        [[-0.9, -0.2], [-0.6, -0.45], [0.6, -0.45], [0.9, -0.2]],
        [[0, -0.45], [0, 0.8]], [[0, 0.8], [0.62, -0.12], [0, -0.2]],
        [[-0.7, -0.75], [-0.35, -0.65], [0, -0.75], [0.35, -0.65], [0.7, -0.75]]
    ],
    spiral: [spiral]
};
const designs = Object.keys(carvings);

function carve(kit, x, y, z, angle, size, name, lean = 0) {
    for (const line of carvings[name]) {
        for (let i = 1; i < line.length; i++) {
            const [ax, ay] = line[i - 1];
            const [bx, by] = line[i];
            const length = Math.hypot(bx - ax, by - ay) * size;
            const shape = new THREE.BoxGeometry(
                length + size * 0.05, size * 0.07, 0.035
            );
            shape.rotateZ(Math.atan2(by - ay, bx - ax));
            shape.translate((ax + bx) / 2 * size, (ay + by) / 2 * size, 0);
            kit.add(shape, {
                at: [x, y, z], rotate: [lean, angle, 0],
                color: 0x9fb8ac, glow: 1
            });
        }
    }
}

function paving(kit, width, depth, y, size = 1.5) {
    for (let x = -width / 2 + size / 2; x < width / 2; x += size) {
        for (let z = -depth / 2 + size / 2; z < depth / 2; z += size) {
            if (kit.random() < 0.1) continue;
            kit.rock(
                x + kit.random(-0.1, 0.1), y + kit.random(-0.05, 0.05),
                z + kit.random(-0.1, 0.1),
                size * kit.random(0.92, 1.12), 0.34,
                size * kit.random(0.92, 1.12),
                { rotate: [0, kit.random(-0.12, 0.12), 0], color: basalt }
            );
        }
    }
}

function tiki(kit, x, z, angle, size = 1) {
    const y = kit.groundAt(x, z);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const part = (px, py, pz, w, h, d) => kit.rock(
        x + (px * cos + pz * sin) * size, y + py * size,
        z + (pz * cos - px * sin) * size,
        w * size, h * size, d * size,
        { rotate: [0, angle, 0], color: 0x66615a, solid: false }
    );
    part(0, 0.1, 0, 1.3, 0.5, 1.2);
    part(-0.27, 0.55, 0.04, 0.42, 0.7, 0.6);
    part(0.27, 0.55, 0.04, 0.42, 0.7, 0.6);
    part(0, 1.15, 0, 1.0, 1.0, 0.75);
    part(-0.55, 1.2, 0.08, 0.28, 0.8, 0.4);
    part(0.55, 1.2, 0.08, 0.28, 0.8, 0.4);
    part(0, 1.02, 0.4, 0.8, 0.2, 0.2);
    part(0, 2.1, 0.03, 1.12, 1.05, 0.9);
    part(0, 2.72, 0, 1.0, 0.34, 0.85);
    part(0, 2.4, 0.42, 1.0, 0.16, 0.22);
    part(0, 2.08, 0.5, 0.26, 0.42, 0.24);
    part(0, 1.76, 0.44, 0.76, 0.18, 0.18);
    for (const side of [-0.27, 0.27]) {
        const at = [
            x + (side * cos + 0.47 * sin) * size, y + 2.2 * size,
            z + (0.47 * cos - side * sin) * size
        ];
        kit.add(new THREE.TorusGeometry(0.15 * size, 0.035 * size, 5, 12), {
            at, rotate: [0, angle, 0], color: 0x9fb8ac, glow: 0.8
        });
    }
    kit.solid(x, y + 1.4 * size, z, size, 2.8 * size, size, angle);
}

function temple(kit) {
    const width = 17;
    const depth = 25;
    paving(kit, width, depth, 0.18);

    const wall = (x, z, along) => {
        const y = Math.min(kit.groundAt(x, z), 0);
        const h = kit.random(0.9, 1.7);
        kit.rock(x, y + h / 2 - 0.25, z, along ? 1.5 : 0.5, h, along ? 0.5 : 1.5, {
            rotate: [kit.random(-0.08, 0.08), kit.random(-0.1, 0.1), 0],
            color: basalt
        });
    };
    for (let z = -depth / 2; z <= depth / 2; z += 1.5) {
        for (const x of [-width / 2 - 0.6, width / 2 + 0.6]) {
            if (kit.random() > 0.14) wall(x, z, false);
        }
    }
    for (let x = -width / 2; x <= width / 2; x += 1.5) {
        if (Math.abs(x) > 1.6 && kit.random() > 0.14) {
            wall(x, depth / 2 + 0.6, true);
        }
    }

    const back = -depth / 2 + 4;
    for (let step = 0; step < 3; step++) {
        const w = 14 - step * 2.4;
        const d = 6.4 - step * 1.6;
        const y = 0.45 + step * 0.85;
        const blocks = Math.round(w / 1.3);
        for (let i = 0; i < blocks; i++) {
            const x = (i + 0.5) / blocks * w - w / 2;
            for (const z of [back - d / 2, back + d / 2]) {
                kit.rock(x, y, z, w / blocks * 1.04, 0.95, 0.85, {
                    rotate: [0, kit.random(-0.07, 0.07), 0], color: coral
                });
            }
        }
        kit.rock(0, y, back, w * 0.99, 0.82, d, { color: 0x8a7c66 });
    }
    for (let i = 0; i < 6; i++) {
        kit.rock(0, 0.24 + i * 0.41, back + 5.5 - i * 0.62, 2.2, 0.44, 0.9, {
            color: coral
        });
    }
    kit.chest(0, 2.62, back + 0.2);
    for (let i = 0; i < 7; i++) {
        const x = (i - 3) * 1.35;
        if (i === 1) continue;
        const h = 1.9 + (3 - Math.abs(i - 3)) * 0.32;
        kit.rock(x, 2.3 + h / 2, back - 1.35, 0.95, h, 0.4, {
            rotate: [-0.06, 0, kit.random(-0.05, 0.05)], color: basalt
        });
        if (i % 2 === 0 || i === 3) {
            carve(
                kit, x, 2.55 + h / 2, back - 1.12, 0, 0.33,
                designs[i % designs.length], -0.06
            );
        }
    }
    tiki(kit, -3.4, depth / 2 + 2.4, 0.15, 1.05);
    tiki(kit, 3.4, depth / 2 + 2.4, -0.15, 1.05);
    tiki(kit, -6.6, back + 4.6, 0.4, 0.72);
    tiki(kit, 6.6, back + 4.6, -0.4, 0.72);
    for (let i = 0; i < 16; i++) {
        const angle = kit.random(0, circle);
        const x = Math.cos(angle) * kit.random(12, 19);
        const z = Math.sin(angle) * kit.random(14, 20);
        const size = kit.random(0.4, 1.4);
        kit.rock(x, kit.groundAt(x, z) + size * 0.15, z, size, size * 0.7, size, {
            rotate: [kit.random(-0.4, 0.4), kit.random(0, 3), 0], color: basalt
        });
    }
}

function stoneCircle(kit) {
    const count = 9;
    for (let i = 0; i < count; i++) {
        const a = i / count * circle;
        const x = Math.sin(a) * 9;
        const z = Math.cos(a) * 9;
        const y = kit.groundAt(x, z);
        const h = kit.random(2.3, 3.7);
        if (i === 6) {
            kit.rock(x, y + 0.35, z, 3.1, 0.75, 1.3, {
                rotate: [0, a + 0.4, 0.06], color: basalt
            });
            continue;
        }
        kit.rock(x, y + h / 2 - 0.4, z, 1.5, h, 0.7, {
            rotate: [kit.random(-0.05, 0.05), a, kit.random(-0.06, 0.06)],
            color: basalt
        });
        carve(
            kit, x - Math.sin(a) * 0.4, y + h * 0.48, z - Math.cos(a) * 0.4,
            a + Math.PI, 0.5, designs[i % designs.length]
        );
    }
    const middle = kit.groundAt(0, 0);
    kit.rock(0, middle + 0.35, 0, 3.4, 1.0, 2.6, { color: 0x6b655d });
    for (let i = 0; i < 26; i++) {
        const a = i / 26 * circle;
        const x = Math.sin(a) * 4.6;
        const z = Math.cos(a) * 4.6;
        kit.rock(x, kit.groundAt(x, z) + 0.05, z, 0.95, 0.34, 0.7, {
            rotate: [0, a, 0], color: basalt
        });
    }
    kit.chest(0, middle + 0.82, 0, 0.5);
}

function thatch(kit, x, y, z, w, d, h, angle = 0, tilt = 0) {
    const shape = new THREE.CylinderGeometry(0.2, 0.7071, 1, 4, 5, true);
    shape.rotateY(Math.PI / 4);
    const { position } = shape.attributes;
    for (let i = 0; i < position.count; i++) {
        const up = position.getY(i) + 0.5;
        const bend = 1 - Math.sin(up * Math.PI) * 0.13;
        const ragged = up < 0.01 ? kit.random(-0.05, 0.02) : 0;
        position.setXYZ(
            i, position.getX(i) * bend * w, (up + ragged) * h,
            position.getZ(i) * bend * d
        );
    }
    const smooth = shape.toNonIndexed();
    smooth.computeVertexNormals();
    kit.add(smooth, {
        at: [x, y, z], rotate: [tilt, angle, tilt * 0.6],
        surface: 'leaves', color: straw
    });
    kit.pole(
        [x - w * 0.11, y + h, z], [x + w * 0.11, y + h, z], 0.13,
        { color: straw, surface: 'leaves' }
    );
}

function house(kit, cx, cz, w, d, options = {}) {
    const { floor = kit.groundAt(cx, cz) + 0.75, broken = 0, bottom } = options;
    const wood = { surface: 'wood', color: timber };
    const high = 2.5;
    for (const x of [-w / 2, 0, w / 2]) {
        for (const z of [-d / 2, 0, d / 2]) {
            if (x === 0 && z === 0) continue;
            const low = bottom ?? kit.groundAt(cx + x, cz + z) - 0.5;
            const top = kit.random() < broken ? floor + kit.random(0, 1.8)
                : floor + high;
            kit.pole([cx + x, low, cz + z], [cx + x, top, cz + z], 0.12, {
                ...wood, solid: true
            });
        }
    }
    const planks = Math.round(d / 0.32);
    for (let i = 0; i < planks; i++) {
        if (kit.random() < broken * 0.28) continue;
        kit.box(cx, floor - 0.04, cz + (i + 0.5) / planks * d - d / 2,
            w + 0.3, 0.07, d / planks * 0.93, { ...wood, solid: false });
    }
    kit.solid(cx, floor - 0.06, cz, w + 0.3, 0.12, d);
    const wall = (x, z, length, along, h) => {
        if (kit.random() < broken * 0.55) return;
        const sticks = Math.round(length / 0.13);
        for (let i = 0; i < sticks; i++) {
            const at = (i + 0.5) / sticks * length - length / 2;
            const top = h * kit.random(0.96, 1.02);
            const px = cx + x + (along ? at : 0);
            const pz = cz + z + (along ? 0 : at);
            kit.pole([px, floor, pz], [px, floor + top, pz], 0.055, {
                surface: 'wood', color: bamboo, sides: 5
            });
        }
        kit.solid(
            cx + x, floor + h / 2, cz + z,
            along ? length : 0.12, h, along ? 0.12 : length
        );
    };
    wall(0, -d / 2, w, true, 2.3);
    wall(-w / 2, 0, d, false, 2.3);
    wall(w / 2, 0, d, false, 1.05);
    wall(-w * 0.34, d / 2, w * 0.3, true, 2.3);
    wall(w * 0.34, d / 2, w * 0.3, true, 1.05);
    if (options.roof !== false) {
        const fallen = kit.random() < broken * 0.5;
        thatch(
            kit, cx, floor + high - 0.25 - (fallen ? 0.7 : 0), cz,
            w + 1.9, d + 1.9, 2.6, 0, fallen ? 0.16 : 0
        );
    }
    if (options.steps !== false) {
        const ground = kit.groundAt(cx, cz + d / 2 + 0.8);
        const count = Math.max(1, Math.ceil((floor - ground) / 0.32));
        for (let i = 0; i < count; i++) {
            kit.box(
                cx, floor - (i + 1) * (floor - ground) / (count + 0.5),
                cz + d / 2 + 0.28 + i * 0.32, 1.5, 0.09, 0.34, wood
            );
        }
    }
    return floor;
}

function canoe(kit, x, z, angle, y = kit.groundAt(x, z)) {
    const shape = new THREE.CylinderGeometry(
        0.42, 0.42, 5.6, 9, 10, true, 0, Math.PI
    );
    shape.rotateZ(Math.PI / 2).rotateX(Math.PI);
    const { position } = shape.attributes;
    for (let i = 0; i < position.count; i++) {
        const end = Math.abs(position.getX(i)) / 2.8;
        const thin = 1 - end ** 3 * 0.85;
        position.setY(i, position.getY(i) * thin + end ** 4 * 0.4);
        position.setZ(i, position.getZ(i) * thin);
    }
    shape.computeVertexNormals();
    const wood = { surface: 'wood', color: 0x7b4f2d };
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const at = (px, py, pz) => [
        x + px * cos + pz * sin, y + 0.45 + py, z + pz * cos - px * sin
    ];
    kit.add(shape, { ...wood, at: at(0, 0, 0), rotate: [0, angle, 0] });
    kit.pole(at(-2, -0.25, 1.7), at(2, -0.25, 1.7), 0.09, wood);
    for (const side of [-1.1, 1.1]) {
        kit.pole(at(side, 0.02, -0.4), at(side, -0.2, 1.75), 0.045, wood);
    }
    kit.solid(x, y + 0.3, z, 4.8, 0.6, 0.9, angle);
}

function firePit(kit, x, z) {
    const y = kit.groundAt(x, z);
    for (let i = 0; i < 11; i++) {
        const a = i / 11 * circle;
        kit.rock(x + Math.cos(a) * 0.85, y + 0.1, z + Math.sin(a) * 0.85,
            0.42, 0.32, 0.34, { rotate: [0, -a, 0], color: 0x45403b, solid: false });
    }
    for (let i = 0; i < 6; i++) {
        const a = i / 6 * circle;
        kit.pole(
            [x + Math.cos(a) * 0.6, y + 0.06, z + Math.sin(a) * 0.6],
            [x - Math.cos(a) * 0.1, y + 0.5, z - Math.sin(a) * 0.1],
            0.05, { color: 0x1d1713 }
        );
    }
    for (let i = 0; i < 3; i++) {
        const a = i / 3 * circle + 0.5;
        const px = x + Math.cos(a) * 2.3;
        const pz = z + Math.sin(a) * 2.3;
        const ground = kit.groundAt(px, pz) + 0.2;
        kit.pole(
            [px - Math.sin(a) * 0.9, ground, pz + Math.cos(a) * 0.9],
            [px + Math.sin(a) * 0.9, ground, pz - Math.cos(a) * 0.9],
            0.2, { color: timber, sides: 9 }
        );
    }
}

function rack(kit, x, z) {
    const y = kit.groundAt(x, z);
    for (const side of [-1.4, 1.4]) {
        kit.pole([x + side, y - 0.3, z - 0.5], [x + side, y + 1.9, z], 0.05);
        kit.pole([x + side, y - 0.3, z + 0.5], [x + side, y + 1.9, z], 0.05);
    }
    for (const h of [1.25, 1.8]) {
        kit.pole([x - 1.7, y + h, z], [x + 1.7, y + h, z], 0.035);
    }
    for (let i = 0; i < 7; i++) {
        kit.box(x - 1.2 + i * 0.4, y + 1.55, z, 0.13, 0.42, 0.03, {
            surface: 'metal', color: 0xa9a294, solid: false,
            rotate: [0, kit.random(-0.3, 0.3), 0]
        });
    }
}

function village(kit, { clear }) {
    const homes = [
        [-19, -9, 6, 4.6], [-9, -17, 5.4, 4.4], [6, -18, 6.4, 5],
        [19, -10, 5.4, 4.4], [22, 6, 6, 4.8], [-22, 8, 5.4, 4.6]
    ];
    for (const [x, z, w, d] of homes) house(kit, x, z, w, d);

    // Open meeting house in the middle
    const y = kit.groundAt(0, 2);
    paving(kit, 12, 9, y + 0.12, 1.5);
    for (const x of [-5.4, 0, 5.4]) {
        for (const z of [-4, 4]) {
            kit.pole([x, y - 0.3, z], [x, y + 3.2, z], 0.17, { solid: true });
        }
    }
    thatch(kit, 0, y + 3, 0, 15, 11.5, 4);
    firePit(kit, 0, 14);
    rack(kit, -9, 14);
    rack(kit, 11, 17);
    canoe(kit, -12, 24, 0.3);
    canoe(kit, 4, 27, -0.2);
    tiki(kit, -8.4, 5.4, 0.5, 0.85);
    tiki(kit, 8.4, 5.4, -0.5, 0.85);
    kit.chest(-20.4, kit.groundAt(-19, -9) + 0.75, -10, 0);
    kit.chest(23, kit.groundAt(22, 6) + 0.75, 5, 0);
    clear(0, 0, 24, true);
}

function bunker(kit) {
    const wall = { surface: 'concrete', color: grey };
    const y = kit.groundAt(0, 0);
    kit.box(0, y - 0.6, 0, 10.4, 1.6, 7.4, wall);
    const floor = y + 0.2;
    const h = 2.7;
    kit.box(0, floor + h / 2, -3.3, 10, h, 0.7, wall);
    kit.box(-4.7, floor + h / 2, 0, 0.7, h, 6.4, wall);
    kit.box(4.7, floor + h / 2, 0, 0.7, h, 6.4, wall);
    kit.box(-3.1, floor + 0.55, 3.3, 3.8, 1.1, 0.7, wall);
    kit.box(-3.1, floor + 2.25, 3.3, 3.8, 0.9, 0.7, wall);
    kit.box(3.1, floor + h / 2, 3.3, 3.8, h, 0.7, wall);
    kit.box(0, floor + 2.5, 3.3, 2.5, 0.4, 0.7, wall);
    kit.box(0, floor + h + 0.35, 0, 11.4, 0.75, 8.4, wall);
    for (let i = 0; i < 9; i++) {
        const z = 4.1 + i * 0.5;
        const top = floor - 0.1 - i * 0.3;
        if (i > 0 && top < kit.groundAt(0, z) - 0.25) break;
        kit.box(0, top - 0.6, z, 2.2, 1.2, 0.55, wall);
    }
    for (let i = 0; i < 7; i++) {
        kit.pole(
            [-5 + i * 1.6, floor + h + 0.6, 4],
            [-5.1 + i * 1.62, floor + h + kit.random(0.9, 1.3), 4.15],
            0.018, { surface: 'metal', color: steel }
        );
    }
    kit.chest(-3.2, floor, -2.2, 0.2);
    for (const [x, z, a] of [[2.8, -2, 0.1], [3.4, -0.7, 0.5], [2.7, -1.6, 0.3]]) {
        kit.box(x, floor + 0.35, z, 0.9, 0.7, 0.6, {
            surface: 'wood', color: 0x5f6340, rotate: [0, a, 0]
        });
    }

    const rust = { surface: 'metal', color: steel };
    for (const [x, z, a] of [[-13, 6, -0.25], [12, 8, 0.3]]) {
        const base = kit.groundAt(x, z);
        kit.add(new THREE.CylinderGeometry(3.4, 3.6, 1.2, 28), {
            ...wall, at: [x, base - 0.25, z]
        });
        kit.solid(x, base - 0.25, z, 5.6, 1.2, 5.6);
        kit.add(new THREE.CylinderGeometry(0.75, 1.05, 1.1, 18), {
            ...rust, at: [x, base + 0.9, z]
        });
        kit.solid(x, base + 1.3, z, 1.6, 2, 1.6);
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const at = (px, py, pz) => [
            x + px * cos + pz * sin, base + py, z + pz * cos - px * sin
        ];
        kit.pole(at(0, 1.75, -1.5), at(0, 2.05, 1.2), 0.34, { ...rust, sides: 16 });
        kit.pole(at(0, 2.05, 1.2), at(0, 2.65, 6.4), 0.2, {
            ...rust, sides: 14, taper: 0.62
        });
        for (const side of [-0.95, 0.95]) {
            kit.box(...at(side, 1.75, 0.75), 1.15, 1.9, 0.07, {
                ...rust, rotate: [-0.2, a, 0], solid: false
            });
        }
        for (let i = 0; i < 14; i++) {
            const b = i / 14 * circle + a;
            if (Math.cos(b - a) > 0.3) continue;
            kit.rock(
                x + Math.sin(b) * 4.2, base + 0.4, z + Math.cos(b) * 4.2,
                1.5, 0.9, 0.7, { rotate: [0, b, 0], color: 0x80745a }
            );
        }
    }
}

function lattice(kit, height, wide, narrow) {
    const rust = { surface: 'metal', color: steel };
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const base = Math.min(...corners.map(([x, z]) =>
        kit.groundAt(x * wide, z * wide)));
    const at = (corner, part) => {
        const size = wide + (narrow - wide) * part;
        return [corner[0] * size, base + part * height, corner[1] * size];
    };
    const levels = 9;
    for (const [i, corner] of corners.entries()) {
        const next = corners[(i + 1) % 4];
        kit.pole(at(corner, 0), at(corner, 1), 0.1, { ...rust, sides: 6 });
        kit.box(corner[0] * wide, base - 0.3, corner[1] * wide, 1.3, 1.5, 1.3, {
            surface: 'concrete', color: grey
        });
        for (let k = 0; k < levels; k++) {
            const a = k / levels;
            const b = (k + 1) / levels;
            kit.pole(at(corner, a), at(next, b), 0.04, { ...rust, sides: 5 });
            kit.pole(at(next, a), at(corner, b), 0.04, { ...rust, sides: 5 });
            kit.pole(at(corner, b), at(next, b), 0.05, { ...rust, sides: 5 });
        }
    }
    return base;
}

function radioTower(kit) {
    const rust = { surface: 'metal', color: steel };
    const base = lattice(kit, 34, 2.6, 0.5);
    kit.pole([0, base + 33, 0], [0, base + 42, 0], 0.07, { ...rust, sides: 6 });
    for (const [y, a, size] of [[24, 0.4, 1.3], [27.5, 2.6, 1], [20, 4.4, 0.9]]) {
        const dish = new THREE.SphereGeometry(size, 20, 7, 0, circle, 0, 0.95);
        dish.rotateX(-Math.PI / 2);
        kit.add(dish, {
            surface: 'metal', color: 0xb9b5a8, rotate: [0, a, 0],
            at: [Math.sin(a) * 0.6, base + y, Math.cos(a) * 0.6]
        });
    }
    const y = kit.groundAt(8, 0);
    const wall = { surface: 'concrete', color: 0x9c968a };
    kit.box(8, y - 0.4, 0, 5.4, 1.1, 4.4, wall);
    kit.box(8, y + 1.4, -2, 5, 2.6, 0.25, wall);
    kit.box(5.6, y + 1.4, 0, 0.25, 2.6, 4, wall);
    kit.box(10.4, y + 1.4, 0, 0.25, 2.6, 4, wall);
    kit.box(6.6, y + 1.4, 2, 1.9, 2.6, 0.25, wall);
    kit.box(9.7, y + 1.4, 2, 1.6, 2.6, 0.25, wall);
    kit.box(8, y + 2.8, 0, 5.8, 0.14, 4.9, { ...rust, rotate: [0.05, 0, 0.02] });
    kit.box(9.6, y + 0.8, -1.4, 1.2, 1.4, 0.7, rust);
    kit.chest(7, y + 0.15, -1.4, 0);
}

function lookout(kit) {
    const wood = { surface: 'wood', color: timber };
    const base = kit.groundAt(0, 0);
    const high = 9.6;
    const half = 2.2;
    for (const x of [-half, half]) {
        for (const z of [-half, half]) {
            kit.pole(
                [x, kit.groundAt(x, z) - 0.6, z],
                [x, base + high + 3, z], 0.16, { ...wood, solid: true }
            );
        }
    }

    const steps = Math.round(high / 0.3);
    for (let i = 0; i < steps; i++) {
        const side = Math.floor(i / 8) % 4;
        const corner = i % 8 === 7;
        const along = (i % 8 - 3.5) * 0.58 + (corner ? 0.32 : 0);
        const angle = side * Math.PI / 2;
        const out = half + 0.62;
        const x = Math.cos(angle) * along + Math.sin(angle) * out;
        const z = Math.cos(angle) * out - Math.sin(angle) * along;
        const y = base + (i + 1) * high / steps;
        kit.box(x, y - 0.05, z, corner ? 1.25 : 0.62, 0.1, 1.15, {
            ...wood, rotate: [0, angle, 0]
        });
        if (i % 2 === 0) {
            const rail = half + 1.17;
            const rx = Math.cos(angle) * along + Math.sin(angle) * rail;
            const rz = Math.cos(angle) * rail - Math.sin(angle) * along;
            kit.pole([rx, y, rz], [rx, y + 0.95, rz], 0.03, wood);
        }
    }
    const y = base + high;
    kit.box(0, y - 0.05, 0, half * 2 + 0.3, 0.12, half * 2 + 0.3, wood);
    const last = Math.floor((steps - 1) / 8) % 4;
    for (let side = 0; side < 4; side++) {
        if (side === last) continue;
        const angle = side * Math.PI / 2;
        const x = Math.sin(angle) * half;
        const z = Math.cos(angle) * half;
        kit.box(x, y + 0.95, z, half * 2, 0.08, 0.08, {
            ...wood, rotate: [0, angle, 0], solid: false
        });
        kit.solid(x, y + 0.55, z, half * 2, 1, 0.1, angle);
        for (let i = -3; i <= 3; i++) {
            const px = x + Math.cos(angle) * i * 0.66;
            const pz = z - Math.sin(angle) * i * 0.66;
            kit.pole([px, y, pz], [px, y + 0.95, pz], 0.035, wood);
        }
    }
    thatch(kit, 0, y + 2.75, 0, half * 2 + 2, half * 2 + 2, 2.2);
    kit.chest(-1.3, y + 0.02, -1.3, 0.8);
}

function camp(kit) {
    const y = kit.groundAt(0, 0);
    for (const x of [-1.8, 0, 1.8]) {
        kit.pole([x, y - 0.3, 1.5], [x, y + 2.1, 1.5], 0.07, { solid: true });
        kit.pole([x, y + 2.15, 1.7], [x, y + 0.1, -1.9], 0.05);
    }
    kit.pole([-2.1, y + 2.1, 1.5], [2.1, y + 2.1, 1.5], 0.06);
    kit.box(0, y + 1.15, -0.1, 4.4, 0.16, 4.1, {
        surface: 'leaves', color: 0x7d7a3e, rotate: [-0.52, 0, 0]
    });
    kit.box(0, y + 0.12, 0.3, 3.4, 0.14, 1.9, {
        surface: 'leaves', color: straw
    });
    firePit(kit, 0.5, 5.6);
    rack(kit, -5.5, 3);
    canoe(kit, 7, 4, 1.2);
    kit.chest(3.1, kit.groundAt(3.1, 0.6), 0.6, 0.35);
    for (let i = 0; i < 9; i++) {
        const x = kit.random(-8, 8);
        const z = kit.random(-7, 9);
        const ground = kit.groundAt(x, z) + 0.1;
        const a = kit.random(0, 3);
        kit.pole(
            [x, ground, z],
            [x + Math.cos(a) * 1.6, ground + 0.1, z + Math.sin(a) * 1.6],
            kit.random(0.04, 0.1), { color: 0x9a9182 }
        );
    }
}

function airfield(kit, { clear }) {
    const slab = 6;
    for (let i = -38; i <= 38; i++) {
        const z = i * slab;
        if (i % 3 === 0) clear(0, z, 17);
        for (let k = -1; k <= 1; k++) {
            if (kit.random() < 0.09) continue;
            const x = k * slab;
            const a = kit.groundAt(x, z - slab / 2);
            const b = kit.groundAt(x, z + slab / 2);
            const c = kit.groundAt(x - slab / 2, z);
            const d = kit.groundAt(x + slab / 2, z);
            const middle = (a + b + c + d) / 4;
            if (Math.abs(b - a) > 1.2 || Math.abs(d - c) > 1.2) continue;
            kit.box(x, middle + 0.03, z, slab * 0.97, 0.34, slab * 0.97, {
                surface: 'concrete', color: 0x9b958a, solid: false,
                rotate: [
                    Math.atan2(a - b, slab) + kit.random(-0.012, 0.012),
                    kit.random(-0.015, 0.015),
                    Math.atan2(d - c, slab) + kit.random(-0.012, 0.012)
                ]
            });
            kit.solid(x, middle + 0.03, z, slab, 0.34, slab);
        }
        if (i % 4 === 0) {
            const y = kit.groundAt(0, z);
            kit.box(0, y + 0.215, z, 0.4, 0.02, 4, {
                surface: 'concrete', color: 0xd6d2c4, solid: false
            });
        }
    }

    const wall = { surface: 'concrete', color: grey };
    const x = 18;
    const y = kit.groundAt(x, 0);
    kit.box(x, y + 3, 0, 5, 7, 5, wall);
    kit.box(x, y + 6.7, 0, 7, 0.35, 7, wall);
    for (const a of [-2.7, 2.7]) {
        for (const b of [-2.7, 2.7]) kit.box(x + a, y + 8, b, 0.35, 2.4, 0.35, wall);
    }
    kit.box(x, y + 9.3, 0, 7.6, 0.35, 7.6, wall);
    kit.pole([x, y + 9.4, 0], [x + 0.3, y + 13, 0], 0.05, {
        surface: 'metal', color: steel
    });

    for (let i = 0; i < 7; i++) {
        const z = 26 + i * 4;
        const ground = kit.groundAt(24, z);
        const arch = new THREE.TorusGeometry(8, 0.14, 6, 22, Math.PI);
        kit.add(arch, {
            surface: 'metal', color: steel, at: [24, ground - 0.2, z],
            rotate: [kit.random(-0.05, 0.05), 0, 0]
        });
        if (i % 2 === 0 && i < 6) {
            const sheet = new THREE.CylinderGeometry(
                8.12, 8.12, 7.8, 12, 1, true, 0.6 + i * 0.35, 1.1
            );
            sheet.rotateX(Math.PI / 2);
            kit.add(sheet, {
                surface: 'metal', color: 0x7d8078, at: [24, ground - 0.2, z + 4]
            });
        }
    }
    kit.chest(21, kit.groundAt(21, 40), 40, 1.2);
    kit.chest(x, y + 6.88, 1, 0);
}

function resort(kit, { seaLevel }) {
    const wood = { surface: 'wood', color: 0x7f705c };
    const deck = seaLevel + 1.7;
    const walk = (x0, z0, x1, z1) => {
        const length = Math.hypot(x1 - x0, z1 - z0);
        const angle = Math.atan2(x1 - x0, z1 - z0);
        const count = Math.round(length / 0.36);
        for (let i = 0; i < count; i++) {
            if (kit.random() < 0.05) continue;
            const part = (i + 0.5) / count;
            kit.box(
                x0 + (x1 - x0) * part, deck + kit.random(-0.02, 0.02),
                z0 + (z1 - z0) * part, 2.2, 0.08, 0.32,
                {
                    ...wood, solid: false,
                    rotate: [kit.random(-0.02, 0.02), angle, kit.random(-0.03, 0.03)]
                }
            );
        }
        kit.solid(
            (x0 + x1) / 2, deck - 0.05, (z0 + z1) / 2, 2.3, 0.16, length, angle
        );
        for (let i = 0; i <= length / 4; i++) {
            const part = i * 4 / length;
            for (const side of [-1, 1]) {
                const x = x0 + (x1 - x0) * part + Math.cos(angle) * side;
                const z = z0 + (z1 - z0) * part - Math.sin(angle) * side;
                kit.pole(
                    [x, seaLevel - 5, z],
                    [x, deck + (i % 2 ? 0.7 : 0), z], 0.11, wood
                );
            }
        }
    };
    walk(0, -6, 0, 104);

    const beach = kit.groundAt(0, -7);
    const steps = Math.max(1, Math.ceil((deck - beach) / 0.32));
    for (let i = 0; i < steps; i++) {
        kit.box(0, deck - (i + 1) * (deck - beach) / (steps + 0.5),
            -6.2 - i * 0.36, 2.2, 0.1, 0.4, wood);
    }
    for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        const z = 34 + Math.floor(i / 2) * 20;
        walk(side, z, side * 9.5, z);
        const x = side * 13;
        house(kit, x, z, 7, 6, {
            floor: deck + 0.02, bottom: seaLevel - 5, steps: false,
            broken: i === 2 || i === 5 ? 0.9 : 0.22, roof: i !== 5
        });
        if (i === 3 || i === 6) kit.chest(x + side, deck + 0.05, z - 2, 0);
    }
}

export const buildings = {
    temple: { size: 16, build: temple },
    stoneCircle: { size: 11, build: stoneCircle },
    village: { size: 26, build: village },
    bunker: { size: 14, build: bunker },
    radioTower: { size: 8, build: radioTower },
    lookout: { size: 5, build: lookout },
    camp: { size: 9, build: camp },
    airfield: { size: 20, build: airfield },
    resort: { size: 6, build: resort, onSand: true }
};