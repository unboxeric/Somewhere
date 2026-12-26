import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toWorld } from './scale.js';
import { distance as far } from './distance.js';
import { buildings } from './buildings.js';


const map = [
    { name: 'Vaitape village', type: 'village', x: -3.2, z: -0.4, turn: 60, open: 62 },
    { name: 'Marae Fare Opu', type: 'temple', x: 0.6, z: -10.8, turn: 200, open: 38 },
    { name: 'Temple of Otemanu', type: 'temple', x: 2.6, z: -8.4, turn: 20, open: 34 },
    { name: 'Turtle stones', type: 'stoneCircle', x: 1.6, z: 0.4, turn: 0, open: 26 },
    { name: 'Singing stones', type: 'stoneCircle', x: -16, z: -19, turn: 40, open: 26 },
    { name: 'Matira guns', type: 'bunker', x: 0.4, z: 10.8, turn: 200, open: 30 },
    { name: 'Fitiiu guns', type: 'bunker', x: 9.8, z: -12.6, turn: 60, open: 30 },
    { name: 'Toopua guns', type: 'bunker', x: -11.4, z: 5.4, turn: 270, open: 30 },
    { name: 'Pahia radio tower', type: 'radioTower', x: -1.6, z: -16.2, turn: 30, open: 24 },
    { name: 'Motu Mute airfield', type: 'airfield', x: -6.2, z: -31.9, turn: 122, open: 24 },
    { name: 'Lookout of Piti Aau', type: 'lookout', x: 18.8, z: 6.8, turn: 90, open: 20 },
    { name: 'Lookout of Faanui', type: 'lookout', x: -5.6, z: -8.2, turn: 0, open: 20 },
    { name: 'First camp', type: 'camp', x: 20.6, z: 13.4, turn: 250, open: 24 },
    { name: 'Fishing camp', type: 'camp', x: 5.6, z: -28.4, turn: 150, open: 22 },
    { name: 'Matira resort', type: 'resort', x: 3.1, z: 14.4, turn: 95, open: 30 }
];

const viewDistance = 2600 * far.places;
const reach = 2.4;
const metre = toWorld(1);

const finds = [
    '3 ropes', '2 coconuts', 'an old map piece', 'a fishing hook',
    'dry wood', 'a rusty knife', 'a pearl shell', 'clean water'
];

function loadTexture(path, color) {
    const texture = new THREE.TextureLoader().load(path);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

// Stone, wood, dry leaves and metal 
function createMaterial() {
    const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        side: THREE.DoubleSide
    });
    const maps = {
        stoneMap: { value: loadTexture('/textures/rock/diffuse.jpg', true) },
        stoneNormals: { value: loadTexture('/textures/rock/normal.jpg') },
        woodMap: { value: loadTexture('/models/trees/trunk_2.webp', true) },
        night: { value: 0 }
    };
    material.userData.night = maps.night;
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, maps);
        const shared = `
            varying vec3 vPlace;
            varying vec3 vSide;
            varying float vSurface;
            varying float vGlow;
        `;
        shader.vertexShader = `
            attribute float surface;
            attribute float glow;
            ${shared}
        ` + shader.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            vPlace = position;
            vSide = normal;
            vSurface = surface;
            vGlow = glow;
        `);
        shader.fragmentShader = `
            uniform sampler2D stoneMap;
            uniform sampler2D stoneNormals;
            uniform sampler2D woodMap;
            uniform mat3 normalMatrix;
            uniform float night;
            ${shared}
            float hash3(vec3 p) {
                p = fract(p * 0.1031);
                p += dot(p, p.zyx + 31.32);
                return fract((p.x + p.y) * p.z);
            }
            float soft(vec3 p) {
                vec3 i = floor(p);
                vec3 f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                vec2 e = vec2(0.0, 1.0);
                return mix(
                    mix(
                        mix(hash3(i), hash3(i + e.yxx), f.x),
                        mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y
                    ),
                    mix(
                        mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x),
                        mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y
                    ), f.z
                );
            }
        ` + shader.fragmentShader.replace('#include <color_fragment>', `
            #include <color_fragment>
            vec3 side = pow(abs(normalize(vSide)), vec3(4.0));
            side /= side.x + side.y + side.z;
            vec3 uv3 = vPlace / 2.4;
            const vec3 brightness = vec3(0.2126, 0.7152, 0.0722);

            // Bent noise, so the moss has no square edges
            vec3 bent = vPlace + 0.55 * sin(vPlace.yzx * 1.9 + 1.3)
                + 0.16 * sin(vPlace.zxy * 7.1);
            bent = mat3(
                0.79, 0.36, -0.5, -0.12, 0.88, 0.45, 0.6, -0.3, 0.74
            ) * bent;
            float patches = soft(bent * 0.63) * 0.5
                + soft(bent * 1.9) * 0.3 + soft(bent * 6.3) * 0.2;
            bool isStone = vSurface < 0.5;
            bool isWood = vSurface > 0.5 && vSurface < 1.5;
            bool isLeaves = vSurface > 1.5 && vSurface < 2.5;
            bool isMetal = vSurface > 2.5 && vSurface < 3.5;
            float shine = 0.92;
            if (isStone || vSurface > 3.5) {
                vec3 stone =
                    texture2D(stoneMap, uv3.zy).rgb * side.x +
                    texture2D(stoneMap, uv3.xz).rgb * side.y +
                    texture2D(stoneMap, uv3.xy).rgb * side.z;
                float grain = dot(stone, brightness) / 0.16;
                diffuseColor.rgb *= clamp(
                    mix(1.0, grain, isStone ? 0.55 : 0.25), 0.45, 1.5
                );

                // Rain leaves dark lines on concrete
                if (!isStone) {
                    float streak = soft(vec3(vPlace.xz * 3.0, vPlace.y * 0.25));
                    diffuseColor.rgb *= 0.62 + streak * 0.55;
                }
                float moss = smoothstep(
                    0.46, 0.78, patches + max(vSide.y, 0.0) * 0.14
                );
                diffuseColor.rgb = mix(
                    diffuseColor.rgb,
                    vec3(0.06, 0.075, 0.022) * (0.6 + grain * 0.4),
                    moss * 0.75
                );
            } else if (isWood) {
                vec2 along = side.y > 0.6 ? vPlace.xz : vec2(
                    vPlace.x + vPlace.z, vPlace.y
                );
                float grain = dot(
                    texture2D(woodMap, along * vec2(0.9, 0.35)).rgb, brightness
                ) / 0.17;
                float line = soft(vec3(along * vec2(22.0, 1.6), 1.0));
                diffuseColor.rgb *= clamp(grain, 0.4, 1.7) * (0.7 + line * 0.6);
                diffuseColor.rgb = mix(
                    diffuseColor.rgb, vec3(0.3, 0.29, 0.26), patches * 0.35
                );
            } else if (isLeaves) {
                float straw = soft(vPlace * vec3(26.0, 2.4, 26.0));
                float layers = fract(vPlace.y * 2.6 + straw * 0.3);
                diffuseColor.rgb *= (0.45 + straw * 0.85) * (0.62 + layers * 0.5);
            } else if (isMetal) {
                float rust = smoothstep(0.35, 0.62, patches);
                diffuseColor.rgb = mix(
                    diffuseColor.rgb,
                    vec3(0.2, 0.075, 0.03) * (0.5 + soft(vPlace * 19.0)),
                    rust
                );
                shine = mix(0.45, 0.95, rust);
            }
        `).replace('#include <roughnessmap_fragment>', `
            float roughnessFactor = shine;
        `).replace('#include <normal_fragment_maps>', `
            #include <normal_fragment_maps>
            if (vSurface < 0.5) {
                vec2 bx = texture2D(stoneNormals, uv3.zy).xy * 2.0 - 1.0;
                vec2 by = texture2D(stoneNormals, uv3.xz).xy * 2.0 - 1.0;
                vec2 bz = texture2D(stoneNormals, uv3.xy).xy * 2.0 - 1.0;
                vec3 bump =
                    vec3(0.0, bx.y, bx.x) * side.x +
                    vec3(by.x, 0.0, by.y) * side.y +
                    vec3(bz.x, bz.y, 0.0) * side.z;
                vec3 turned = normalize(normalMatrix * (bump + 1e-5));
                normal = normalize(normal + turned * length(bump) * 0.55);
            }
        `).replace('#include <lights_fragment_end>', `
            #include <lights_fragment_end>
            // Light that comes back from the ground is warm, not blue
            reflectedLight.indirectDiffuse *= vec3(1.12, 0.96, 0.74);
        `).replace('#include <emissivemap_fragment>', `
            #include <emissivemap_fragment>
            totalEmissiveRadiance += vec3(0.12, 0.75, 0.62) * vGlow
                * (0.12 + night * 1.5);
        `);
    };
    return material;
}

function createKit(groundAt) {
    const parts = [];
    const solids = [];
    const chests = [];
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const angles = new THREE.Euler();
    let seed = 7;

    function random(low = 0, high = 1) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return low + seed / 4294967296 * (high - low);
    }

    function add(shape, options) {
        const {
            at = [0, 0, 0], rotate = [0, 0, 0], color = 0x888888,
            surface = 'stone', glow = 0
        } = options;
        const geometry = shape.index ? shape.toNonIndexed() : shape;
        matrix.compose(
            new THREE.Vector3(...at),
            turn.setFromEuler(angles.set(...rotate, 'YXZ')),
            new THREE.Vector3(1, 1, 1)
        );
        geometry.applyMatrix4(matrix);
        for (const name of Object.keys(geometry.attributes)) {
            if (!['position', 'normal'].includes(name)) {
                geometry.deleteAttribute(name);
            }
        }
        const { count } = geometry.attributes.position;
        const tint = new THREE.Color(color)
            .multiplyScalar(random(0.86, 1.12));
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) tint.toArray(colors, i * 3);
        const kind = ['stone', 'wood', 'leaves', 'metal', 'concrete']
            .indexOf(surface);
        const one = (value) => new THREE.BufferAttribute(
            new Float32Array(count).fill(value), 1
        );
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('surface', one(kind));
        geometry.setAttribute('glow', one(glow));
        parts.push(geometry);
    }

    function solid(x, y, z, w, h, d, angle = 0) {
        solids.push({
            x, z, w: w / 2, d: d / 2,
            bottom: y - h / 2, top: y + h / 2,
            cos: Math.cos(angle), sin: Math.sin(angle)
        });
    }

    function box(x, y, z, w, h, d, options = {}) {
        add(new THREE.BoxGeometry(w, h, d), { ...options, at: [x, y, z] });
        const [tilt = 0, angle = 0, roll = 0] = options.rotate ?? [];
        if (options.solid !== false && Math.abs(tilt) + Math.abs(roll) < 0.3) {
            solid(x, y, z, w, h, d, angle);
        }
    }

    function rock(x, y, z, w, h, d, options = {}) {
        const shape = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);
        const { position } = shape.attributes;
        const point = new THREE.Vector3();
        const shift = random(0, 50);
        for (let i = 0; i < position.count; i++) {
            point.fromBufferAttribute(position, i);
            const round = point.clone().normalize().multiplyScalar(0.62);
            point.lerp(round, 0.3);
            const bump = Math.sin(point.x * 9 + shift) *
                Math.cos(point.y * 8 - shift) + Math.sin(point.z * 10 + shift);
            point.multiplyScalar(1 + bump * 0.035);
            position.setXYZ(i, point.x * w, point.y * h, point.z * d);
        }
        shape.computeVertexNormals();
        add(shape, { color: 0x6f6a64, ...options, at: [x, y, z] });
        const [tilt = 0, angle = 0, roll = 0] = options.rotate ?? [];
        if (options.solid !== false && Math.abs(tilt) + Math.abs(roll) < 0.3) {
            solid(x, y, z, w * 0.92, h * 0.95, d * 0.92, angle);
        }
    }

    function pole(from, to, thick, options = {}) {
        const a = new THREE.Vector3(...from);
        const b = new THREE.Vector3(...to);
        const length = a.distanceTo(b);
        const shape = new THREE.CylinderGeometry(
            thick * (options.taper ?? 1), thick, length, options.sides ?? 7, 1
        );
        const direction = b.clone().sub(a).normalize();
        shape.applyQuaternion(turn.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0), direction
        ));
        add(shape, {
            surface: 'wood', color: 0x6b5138, ...options,
            at: a.lerp(b, 0.5).toArray()
        });
        if (options.solid && direction.y > 0.9) {
            solid(a.x, a.y, a.z, thick * 2, length, thick * 2);
        }
    }

    function chest(x, y, z, angle = 0) {
        chests.push({ x, y, z, angle });
        solid(x, y + 0.3, z, 0.95, 0.6, 0.6, angle);
    }
    return {
        add, box, rock, pole, chest, solid, random, groundAt,
        parts, solids, chests
    };
}

function buildChest(material) {
    const kit = createKit(() => 0);
    const wood = { surface: 'wood', color: 0x7a5230 };
    const iron = { surface: 'metal', color: 0x57534d };
    kit.box(0, 0.2, 0, 0.9, 0.4, 0.55, wood);
    for (const x of [-0.32, 0.32]) kit.box(x, 0.2, 0, 0.07, 0.42, 0.58, iron);
    kit.box(0, 0.03, 0, 0.93, 0.05, 0.58, iron);
    const bottom = mergeGeometries(kit.parts.splice(0));
    const round = new THREE.CylinderGeometry(
        0.275, 0.275, 0.9, 12, 1, false, 0, Math.PI
    );
    kit.add(round.rotateZ(Math.PI / 2).rotateX(-Math.PI / 2)
        .scale(1, 0.7, 1).translate(0, 0, 0.275), wood);
    for (const x of [-0.32, 0.32]) {
        const band = new THREE.CylinderGeometry(
            0.288, 0.288, 0.07, 12, 1, false, 0, Math.PI
        );
        kit.add(band.rotateZ(Math.PI / 2).rotateX(-Math.PI / 2)
            .scale(1, 0.7, 1).translate(x, 0, 0.275), iron);
    }
    kit.box(0, -0.02, 0.57, 0.12, 0.14, 0.04, iron);
    const lid = mergeGeometries(kit.parts);
    return () => {
        const group = new THREE.Group();
        const top = new THREE.Mesh(lid, material);
        top.position.set(0, 0.4, -0.275);
        group.add(new THREE.Mesh(bottom, material), top);
        group.userData.lid = top;
        return group;
    };
}


function findFlat(ground, x, z, size) {
    let best = null;
    for (let i = 0; i < 90; i++) {
        const distance = Math.sqrt(i) * 0.075;
        const px = x + Math.cos(i * 2.4) * distance;
        const pz = z + Math.sin(i * 2.4) * distance;
        let low = Infinity;
        let high = -Infinity;
        for (let k = 0; k < 13; k++) {
            const angle = k * 1.05;
            const r = k === 0 ? 0 : toWorld(size) * (k % 2 ? 0.5 : 1);
            const spot = ground.sample(
                px + Math.cos(angle) * r, pz + Math.sin(angle) * r
            );
            const height = spot ? spot.height : -0.03;
            low = Math.min(low, height);
            high = Math.max(high, height);
        }
        const middle = ground.sample(px, pz);
        if (!middle) continue;
        const score = high - low + distance * 0.02 + (low < 0 ? 0.1 : 0);
        if (!best || score < best.score) {
            best = { x: px, z: pz, y: middle.height, score };
        }
    }
    return best;
}

export function createPlaces(ground) {
    const group = new THREE.Group();
    group.name = 'Places';
    const material = createMaterial();
    const newChest = buildChest(material);
    const places = [];
    for (const [index, item] of map.entries()) {
        const { size, build, onSand } = buildings[item.type];
        const spot = onSand
            ? { x: item.x, z: item.z, y: 0 }
            : findFlat(ground, item.x, item.z, size);
        if (!spot) continue;
        const angle = THREE.MathUtils.degToRad(item.turn);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const toMap = (x, z) => [
            spot.x + toWorld(x * cos + z * sin),
            spot.z + toWorld(z * cos - x * sin)
        ];
        const groundAt = (x, z) =>
            (ground.heightAt(...toMap(x, z)) - spot.y) / metre;
        const kit = createKit(groundAt);
        const clear = (x, z, radius, bare) =>
            ground.clear(...toMap(x, z), toWorld(radius), bare);
        clear(0, 0, item.open);
        build(kit, { clear, seaLevel: -spot.y / metre });
        const mesh = new THREE.Mesh(mergeGeometries(kit.parts), material);
        mesh.name = item.name;
        mesh.position.set(spot.x, spot.y, spot.z);
        mesh.rotation.y = angle;
        mesh.scale.setScalar(metre);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        for (const part of kit.parts) part.dispose();
        const chests = kit.chests.map((data, i) => {
            const chest = newChest();
            chest.position.set(data.x, data.y, data.z);
            chest.rotation.y = data.angle;
            chest.traverse((part) => {
                part.castShadow = part.receiveShadow = true;
            });
            mesh.add(chest);
            const [x, z] = toMap(data.x, data.z);
            return {
                chest, x, z, y: spot.y + data.y * metre,
                open: 0, opened: false,
                find: finds[(index * 3 + i * 5) % finds.length]
            };
        });
        mesh.geometry.computeBoundingSphere();
        group.add(mesh);
        places.push({
            ...item, x: spot.x, y: spot.y, z: spot.z, cos, sin, mesh, chests,
            solids: kit.solids,
            radius: mesh.geometry.boundingSphere.radius
                + mesh.geometry.boundingSphere.center.length()
        });
    }
    console.log('Places:', places.length);

    function visit(x, z, use) {
        for (const place of places) {
            const dx = (x - place.x) / metre;
            const dz = (z - place.z) / metre;
            if (dx * dx + dz * dz > place.radius ** 2) continue;
            const px = dx * place.cos - dz * place.sin;
            const pz = dz * place.cos + dx * place.sin;
            for (const box of place.solids) {
                const bx = px - box.x;
                const bz = pz - box.z;
                const across = Math.abs(bx * box.cos - bz * box.sin);
                const along = Math.abs(bz * box.cos + bx * box.sin);
                use(box, across - box.w, along - box.d, place.y);
            }
        }
    }

    function floorAt(x, z, feet, terrain) {
        let floor = terrain;
        visit(x, z, (box, across, along, base) => {
            if (across > 0.12 || along > 0.12) return;
            const top = base + box.top * metre;
            if (top <= feet + 0.48 * metre && top > floor) floor = top;
        });
        return floor;
    }

    function blocked(x, z, feet) {
        let hit = false;
        visit(x, z, (box, across, along, base) => {
            if (across > 0.24 || along > 0.24) return;
            const bottom = base + box.bottom * metre;
            const top = base + box.top * metre;
            hit ||= top > feet + 0.48 * metre && bottom < feet + 1.7 * metre;
        });
        return hit;
    }

    function nearestChest(position) {
        let nearest = null;
        let best = reach * metre;
        for (const place of places) {
            for (const chest of place.chests) {
                const distance = Math.hypot(
                    chest.x - position.x,
                    chest.y - position.y,
                    chest.z - position.z
                );
                if (chest.opened || distance > best) continue;
                best = distance;
                nearest = chest;
            }
        }
        return nearest;
    }

    // Listen for chest event
    function open(chest) {
        chest.opened = true;
        window.dispatchEvent(new CustomEvent('chest', {
            detail: { find: chest.find }
        }));
    }

    function placeAt(position) {
        return places.find((place) => Math.hypot(
            place.x - position.x, place.z - position.z
        ) < toWorld(place.open + 12));
    }

    function update(camera, delta, night) {
        material.userData.night.value = night;
        for (const place of places) {
            place.mesh.visible = camera.position.distanceTo(place.mesh.position)
                < toWorld(viewDistance);
            for (const item of place.chests) {
                if (!item.opened || item.open >= 1) continue;
                item.open = Math.min(1, item.open + delta * 1.6);
                const ease = 1 - (1 - item.open) ** 3;
                item.chest.userData.lid.rotation.x = -1.9 * ease;
            }
        }
    }
    return {
        group, places, floorAt, blocked, nearestChest, open, placeAt, update
    };
}