import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toWorld } from './scale.js';
import { look } from './look.js';

const { clamp, smoothstep, damp } = THREE.MathUtils;

const colours = {
    Skin: 'skin', Hair: 'hair', Shirt: 'shirt', Trousers: 'trousers',
    Leather: 'leather', Hat: 'hatColour', HatBand: 'leather', Backpack: 'backpackColour',
    BackpackStraps: 'leather', Scarf: 'scarfColour',
    Gaiter: 'gaiterColour', Watch: 'leather',
    BackpackRoll: '#7a6a50', BackpackMetal: '#9a7b45', Metal: '#9a7b45',
    Rubber: '#1f1b18', Buttons: '#3b2a1c', Laces: '#6d5a41',
    Necklace: '#2a1c12', NecklaceTooth: '#e8dcc0',
    WatchCase: '#b8b4aa', WatchFace: '#10161a'
};
const paintedSkin = new THREE.Color('#ab795e');
const extras = ['hat', 'backpack', 'gaiter', 'scarf', 'necklace', 'watch'];

const loops = [
    { name: 'Walk', speed: 1.5, stride: 1.46 },
    { name: 'Jog', speed: 3.0, stride: 2.4 },
    { name: 'Run', speed: 4.4, stride: 2.74 }
];
const neck = 1.53;

const noise = `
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
`;

const worn = (clean, dirty) => `
    diffuseColor.rgb *= 0.78 + soft(vBody * vec3(13.0, 8.0, 13.0)) * 0.36;
    float dirt = smoothstep(${clean}, 0.92, soft(vBody * 7.0 + 3.0));
    dirt = max(dirt, 1.0 - smoothstep(0.15, 0.62, vBody.y + dirt * 0.1));
    diffuseColor.rgb = mix(
        diffuseColor.rgb, vec3(0.2, 0.15, 0.09), dirt * ${dirty}
    );
`;

const surfaces = {
    Skin: `
        // The mask hides the face behind it, so no skin can poke through
        float around = vBody.z - 0.02;
        around /= max(length(vec2(vBody.x, around)), 0.001);
        float maskTop = 1.658 + around * 0.0305;
        if (mask > 0.9 && vBody.y > 1.59 && vBody.y < maskTop) discard;
        diffuseColor.rgb *= 0.94 + soft(vBody * 900.0) * 0.12;
        float side = abs(vBody.x);

        // Beard: chin, cheeks and up to the ears, but not on the lips
        float top = mix(1.715, 1.648, smoothstep(0.055, 0.105, vBody.z));
        top += 0.014 * (1.0 - smoothstep(0.024, 0.036, side));
        float chin = 1.0 - smoothstep(top - 0.012, top + 0.006, vBody.y);
        chin *= smoothstep(1.55, 1.59, vBody.y) * smoothstep(0.03, 0.05, vBody.z);
        chin *= smoothstep(0.95, 1.25, length(
            vec2(side / 0.027, (vBody.y - 1.636) / 0.0115)
        ));
        float strands = soft(vBody * vec3(1700.0, 650.0, 1700.0));
        diffuseColor.rgb = mix(
            diffuseColor.rgb,
            hairColour * (0.12 + strands * 0.4),
            chin * min(beard * (0.45 + strands * 0.9), 0.96)
        );

        // Scar from the eyebrow to the cheek
        float along = clamp((1.752 - vBody.y) / 0.085, 0.0, 1.0);
        float cut = abs(
            vBody.x - 0.041 + along * 0.012 + sin(along * 9.0) * 0.0012
        );
        cut += step(1.752, vBody.y) + step(vBody.y, 1.667);
        float mark = (1.0 - smoothstep(0.0009, 0.0032, cut)) * scar;
        mark *= step(0.08, vBody.z);
        diffuseColor.rgb = mix(
            diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.48, 0.46), mark
        );
    `,
    Eyes: `
        // Derp: both eyes look at the nose, and one looks up
        vec2 eyeUv = vMapUv + vec2(0.13, 0.05) * sign(vBody.x) * derp;
        diffuseColor.rgb = texture2D(map, eyeUv).rgb;
        float ring = length(eyeUv - 0.5) * 2.0;
        float iris = smoothstep(0.17, 0.21, ring) - smoothstep(0.42, 0.47, ring);
        float light = dot(diffuseColor.rgb, vec3(0.33));
        diffuseColor.rgb = mix(
            diffuseColor.rgb, eyeColour * (0.35 + light * 16.0), iris
        );
    `,
    Shirt: `
        vec2 threads = sin(vec2(vBody.x + vBody.z, vBody.y) * 2600.0);
        diffuseColor.rgb *= 0.95 + threads.x * threads.y * 0.05;
        ${worn('0.62', '0.3')}
    `,
    Trousers: `
        float twill = sin((vBody.x + vBody.z + vBody.y) * 2100.0);
        diffuseColor.rgb *= 0.96 + twill * 0.05;
        ${worn('0.52', '0.55')}
    `,
    Leather: `
        float scratch = soft(vBody * vec3(140.0, 60.0, 140.0));
        diffuseColor.rgb *= 0.62 + scratch * 0.45 + soft(vBody * 23.0) * 0.4;
        float dust = 1.0 - smoothstep(0.03, 0.17, vBody.y + scratch * 0.05);
        diffuseColor.rgb = mix(
            diffuseColor.rgb, vec3(0.24, 0.18, 0.115), dust * 0.6
        );
    `,
    Rubber: `
        diffuseColor.rgb = mix(
            diffuseColor.rgb, vec3(0.2, 0.15, 0.1), soft(vBody * 60.0) * 0.6
        );
    `,
    Buttons: '',
    Metal: '',
    Laces: '',
    Hair: `
        // Far away the picture gets blurry, so make every strand thicker
        vec2 texel = vMapUv * vec2(512.0, 256.0);
        float blur = 0.5 * log2(max(
            dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel))
        ));
        diffuseColor.a *= 1.0 + max(blur, 0.0) * 0.7;

        // No hair inside the hat
        float edge = 1.765 + (vBody.z - 0.05) * 0.16;
        edge -= 0.024 * smoothstep(0.02, -0.08, vBody.z);
        if (hat > 0.5 && vBody.y > edge) discard;
    `
};
surfaces.Backpack = surfaces.BackpackRoll = surfaces.Scarf = surfaces.Trousers;
surfaces.Hat = surfaces.Shirt;
surfaces.Gaiter = `
    if (hideHead > 0.5) discard;
    vec2 knit = sin(vec2(atan(vBody.x, vBody.z) * 420.0, vBody.y * 5200.0));
    diffuseColor.rgb *= 0.9 + knit.x * knit.y * 0.06 + soft(vBody * 60.0) * 0.2;
`;
surfaces.HatBand = surfaces.BackpackStraps = surfaces.Watch = surfaces.Leather;

const bumps = {
    Skin: ['0.00007', 'soft(p * 1300.0) + soft(p * 700.0)'],
    Shirt: ['0.0011', 'soft(p * vec3(60.0, 18.0, 60.0))'],
    Trousers: ['0.0013', 'soft(p * vec3(56.0, 16.0, 56.0))'],
    Leather: ['0.0011', 'soft(p * 75.0) + soft(p * 260.0) * 0.4']
};
bumps.Backpack = bumps.BackpackRoll = bumps.Trousers;
bumps.Scarf = bumps.Shirt;
bumps.BackpackStraps = bumps.Leather;

function createMaterial(name, map, uniforms) {
    const material = new THREE.MeshStandardMaterial({
        name,
        map,
        roughness: {
            Skin: 0.56, Eyes: 0.08, Hair: 0.78, Leather: 0.58, Metal: 0.38,
            BackpackMetal: 0.4, BackpackStraps: 0.6, NecklaceTooth: 0.4,
            Watch: 0.6, WatchCase: 0.25, WatchFace: 0.12
        }[name] ?? 0.95,
        metalness: /Metal|Case/.test(name) ? 0.85 : 0,
        vertexColors: name === 'Hair',
        side: ['Shirt', 'Trousers', 'Hair', 'Hat', 'Scarf', 'Gaiter'].includes(name)
            ? THREE.DoubleSide
            : THREE.FrontSide
    });

    if (name === 'Hair') {
        material.alphaTest = 0.4;
        material.alphaToCoverage = true;
    }
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = `
            varying vec3 vBody;
        ` + shader.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            vBody = position;
        `);
        shader.fragmentShader = `
            uniform float hideHead;
            uniform float hat;
            uniform float beard;
            uniform float scar;
            uniform float derp;
            uniform float mask;
            uniform vec3 hairColour;
            uniform vec3 eyeColour;
            varying vec3 vBody;
            ${noise}
            ${bumps[name] ? `
            float bumpAt(vec3 p) {
                return (${bumps[name][1]}) * ${bumps[name][0]};
            }` : ''}
        ` + shader.fragmentShader
            .replace('#include <map_fragment>', `
                #include <map_fragment>
                if (hideHead > 0.5 && vBody.y > ${neck.toFixed(2)}) discard;
                ${surfaces[name] ?? ''}
            `)
            .replace('#include <normal_fragment_maps>', bumps[name] ? `
                #include <normal_fragment_maps>
                {
                    // Read the height beside this pixel to find the slope
                    vec3 sideX = dFdx(vBody);
                    vec3 sideY = dFdy(vBody);
                    float here = bumpAt(vBody);
                    vec3 viewX = dFdx(-vViewPosition);
                    vec3 viewY = dFdy(-vViewPosition);
                    float scale = length(viewX) / max(length(sideX), 1e-9);
                    float right = (bumpAt(vBody + sideX) - here) * scale;
                    float above = (bumpAt(vBody + sideY) - here) * scale;
                    vec3 a = cross(viewY, normal);
                    vec3 b = cross(normal, viewX);
                    float area = dot(viewX, a);
                    vec3 grade = sign(area) * (right * a + above * b);
                    normal = normalize(abs(area) * normal - grade);
                }
            ` : name === 'Hair'
                ? 'normal = normalize(vNormal);'
                : '#include <normal_fragment_maps>')
            .replace('#include <lights_fragment_end>', `
                #include <lights_fragment_end>
                reflectedLight.indirectDiffuse *= vec3(1.06, 0.97, 0.82);
                ${name === 'Skin' ? `
                #if NUM_DIR_LIGHTS > 0
                    // A little sunlight travels through skin and turns red
                    float edge = dot(normal, directionalLights[0].direction);
                    reflectedLight.directDiffuse +=
                        directionalLights[0].color * diffuseColor.rgb *
                        vec3(0.05, 0.014, 0.008) *
                        smoothstep(-0.45, 0.1, edge) *
                        (1.0 - smoothstep(0.1, 0.5, edge));
                #endif` : ''}
            `);
    };
    material.customProgramCacheKey = () => `player-${name}`;
    return material;
}

export function createPlayer(scene, heightAt) {
    const group = new THREE.Group();
    group.name = 'Player';
    group.visible = false;
    scene.add(group);
    const uniforms = {
        hideHead: { value: 0 },
        hat: { value: 0 },
        beard: { value: 0 },
        scar: { value: 0 },
        derp: { value: 0 },
        mask: { value: 0 },
        hairColour: { value: new THREE.Color() },
        eyeColour: { value: new THREE.Color() }
    };
    let size = 1;
    const bones = {};
    const actions = {};
    const meshes = [];
    let mixer = null;
    let phase = 0;
    let speed = 0;
    let air = 0;
    let turn = 0;
    let twist = 0;
    let sink = 0;
    let dip = 0;
    let blinkIn = 2;
    let lookIn = 1;
    let mask = 0;
    let maskUp = false;
    const lean = new THREE.Vector3();
    const before = new THREE.Vector3();
    const tilt = new THREE.Vector3();
    const clean = [];

    function dress() {
        size = look.height / 1.8;
        group.scale.setScalar(toWorld(size));
        uniforms.hat.value = look.hat ? 1 : 0;
        uniforms.beard.value = look.beard;
        uniforms.scar.value = look.scar ? 1 : 0;
        uniforms.derp.value = look.derp;
        uniforms.hairColour.value.set(look.hair);
        uniforms.eyeColour.value.set(look.eyes);
        for (const mesh of meshes) {
            const { name, color } = mesh.material;
            const colour = colours[name] ?? '#ffffff';
            color.set(look[colour] ?? colour);
            if (name === 'Skin') {
                for (const c of ['r', 'g', 'b']) color[c] /= paintedSkin[c];
            }
            const extra = extras.find((word) =>
                name.toLowerCase().startsWith(word));
            mesh.visible = !extra || look[extra];

            // There is only room for one thing around the neck
            if (name === 'Scarf' && look.gaiter) mesh.visible = false;
            const shapes = mesh.morphTargetDictionary ?? {};
            for (const [shape, i] of Object.entries(shapes)) {
                mesh.morphTargetInfluences[i] = look[shape] ?? 0;
            }
        }
        maskUp = look.gaiter && look.maskUp;
        mask = maskUp ? 1 : 0;
        moveMask(0);
    }
    dress();
    new GLTFLoader().load('/models/player.glb', ({ scene: rig, animations }) => {
        rig.traverse((part) => {
            if (part.isBone) bones[part.name] = part;
            if (part.isSkinnedMesh) meshes.push(part);
        });
        for (const mesh of meshes) {
            const { name, map } = mesh.material;
            mesh.material = createMaterial(name, map, uniforms);
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;
        }
        dress();
        mixer = new THREE.AnimationMixer(rig);
        for (const clip of animations) {
            const action = mixer.clipAction(clip);
            action.play();
            action.weight = clip.name === 'Idle' ? 1 : 0;
            actions[clip.name] = action;
        }
        for (const [name, bone] of Object.entries(bones)) {
            if (!/^(Hips|Spine|Chest|Head|(UpLeg|Leg|Foot)[LR])$/.test(name)) continue;
            clean.push({
                bone,
                position: bone.position.clone(),
                quaternion: bone.quaternion.clone()
            });
        }
        group.add(rig);
    });

    const matrix = new THREE.Matrix4();
    const back = new THREE.Matrix4();

    function read(bone, position, quaternion) {
        matrix.multiplyMatrices(back, bone.matrixWorld);
        if (position) position.setFromMatrixPosition(matrix);
        if (quaternion) {
            matrix.extractRotation(matrix);
            quaternion.setFromRotationMatrix(matrix);
        }
    }
    const parentTurn = new THREE.Quaternion();
    const boneTurn = new THREE.Quaternion();

    function rotate(bone, rotation) {
        read(bone.parent, null, parentTurn);
        read(bone, null, boneTurn);
        boneTurn.premultiply(rotation);
        bone.quaternion.copy(parentTurn.invert().multiply(boneTurn));
        bone.updateMatrixWorld(true);
    }
    const hip = new THREE.Vector3();
    const knee = new THREE.Vector3();
    const ankle = new THREE.Vector3();
    const goal = new THREE.Vector3();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const axis = new THREE.Vector3();
    const spin = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const angle = (x, y, z) =>
        Math.acos(clamp((x * x + y * y - z * z) / (2 * x * y), -1, 1));

    function bendLeg(side) {
        read(bones[`UpLeg${side}`], hip);
        read(bones[`Leg${side}`], knee);
        read(bones[`Foot${side}`], ankle);
        const thigh = hip.distanceTo(knee);
        const shin = knee.distanceTo(ankle);
        const now = hip.distanceTo(ankle);
        const next = clamp(
            hip.distanceTo(goal), 0.25, (thigh + shin) * 0.998
        );
        axis.crossVectors(
            a.subVectors(ankle, hip), b.subVectors(knee, hip)
        );
        if (axis.lengthSq() < 1e-8) axis.set(-1, 0, 0);
        axis.normalize();
        const hipBend = angle(thigh, next, shin) - angle(thigh, now, shin);
        const kneeBend = angle(thigh, shin, next) - angle(thigh, shin, now);
        rotate(bones[`UpLeg${side}`], spin.setFromAxisAngle(axis, hipBend));
        rotate(bones[`Leg${side}`], spin.setFromAxisAngle(axis, kneeBend));
        read(bones[`Foot${side}`], ankle);
        spin.setFromUnitVectors(
            a.subVectors(ankle, hip).normalize(),
            b.subVectors(goal, hip).normalize()
        );
        rotate(bones[`UpLeg${side}`], spin);
    }
    const spot = new THREE.Vector3();
    const slope = new THREE.Vector3();

    function groundBelow(point) {
        spot.copy(point).applyMatrix4(group.matrixWorld);
        const step = toWorld(0.12);
        const here = heightAt(spot.x, spot.z);
        slope.set(
            here - heightAt(spot.x + step, spot.z),
            step,
            here - heightAt(spot.x, spot.z + step)
        ).normalize().applyAxisAngle(up, -group.rotation.y);
        return (here - group.position.y) / group.scale.y;
    }

    function plantFeet(delta) {
        const feet = ['L', 'R'].map((side) => {
            read(bones[`Foot${side}`], ankle);
            const ground = groundBelow(ankle);
            return { side, ground, point: ankle.clone(), slope: slope.clone() };
        });

        const lowest = clamp(
            Math.min(feet[0].ground, feet[1].ground, 0), -0.4, 0
        );
        sink = damp(sink, lowest, 12, delta);
        bones.Hips.position.y += sink - dip;
        bones.Hips.updateMatrixWorld(true);
        for (const { side, ground, point, slope: tilt } of feet) {
            goal.copy(point);
            goal.y += clamp(ground, -0.45, 0.45);
            bendLeg(side);

            const lifted = smoothstep(point.y, 0.1, 0.22);
            spin.setFromUnitVectors(up, tilt).slerp(
                boneTurn.identity(), lifted
            );
            rotate(bones[`Foot${side}`], spin);
        }
    }

    function setWeights(moving, delta) {
        const ease = 1 - Math.exp(-delta * 10);
        const weights = { Idle: 1, Air: 0, Walk: 0, Jog: 0, Run: 0 };
        let stride = loops[0].stride;
        if (moving > 0.05) {
            const start = smoothstep(moving, 0.05, 0.7);
            let i = 0;
            while (i < loops.length - 2 && moving > loops[i + 1].speed) i++;
            const mix = smoothstep(
                moving, loops[i].speed + 0.35, loops[i + 1].speed
            );
            weights.Idle = 1 - start;
            weights[loops[i].name] = start * (1 - mix);
            weights[loops[i + 1].name] = start * mix;
            stride = loops[i].stride * (1 - mix) + loops[i + 1].stride * mix;
        }
        for (const name of Object.keys(weights)) {
            const goalWeight = name === 'Air' ? air : weights[name] * (1 - air);
            const action = actions[name];
            action.weight += (goalWeight - action.weight) * ease;
        }
        return stride * size;
    }

    function update(state, delta) {
        if (!mixer) return;
        const { feet, yaw, velocity, onGround, impact, firstPerson } = state;
        const forward = -Math.sin(yaw) * velocity.x - Math.cos(yaw) * velocity.z;
        const moving = Math.hypot(velocity.x, velocity.z);
        speed = damp(speed, moving, 12, delta);
        air = damp(air, onGround ? 0 : 1, onGround ? 14 : 9, delta);

        const backwards = firstPerson && forward < -0.25 * moving;
        let aim = yaw + Math.PI;
        if (moving > 0.15) {
            aim = Math.atan2(velocity.x, velocity.z) + (backwards ? Math.PI : 0);
        } else if (!firstPerson) {
            aim = turn;
        }
        const difference = Math.atan2(Math.sin(aim - turn), Math.cos(aim - turn));
        turn += difference * (1 - Math.exp(-delta * (firstPerson ? 14 : 9)));
        const stride = setWeights(speed, delta);
        phase += speed * delta / stride * (backwards ? -1 : 1);
        phase -= Math.floor(phase);
        for (const { name } of loops) {
            actions[name].time = phase * actions[name].getClip().duration;
        }
        actions.Idle.time = (actions.Idle.time + delta)
            % actions.Idle.getClip().duration;
        actions.Air.time = clamp(
            actions.Air.time + (onGround ? -1 : delta * 0.8),
            0,
            actions.Air.getClip().duration - 0.001
        );

        for (const { bone, position, quaternion } of clean) {
            bone.position.copy(position);
            bone.quaternion.copy(quaternion);
        }
        mixer.update(0);
        for (const { bone, position, quaternion } of clean) {
            position.copy(bone.position);
            quaternion.copy(bone.quaternion);
        }
        group.rotation.y = turn;
        group.position.copy(feet);
        if (firstPerson) {
            group.position.x += Math.sin(yaw) * toWorld(0.17);
            group.position.z += Math.cos(yaw) * toWorld(0.17);
        }
        uniforms.hideHead.value = firstPerson ? 1 : 0;
        group.updateMatrixWorld(true);
        back.copy(group.matrixWorld).invert();

        const face = Math.atan2(
            Math.sin(yaw + Math.PI - turn), Math.cos(yaw + Math.PI - turn)
        );
        twist = damp(twist, clamp(face, -1.25, 1.25), 10, delta);
        for (const [name, part] of [['Spine', 0.25], ['Chest', 0.35], ['Head', 0.3]]) {
            rotate(bones[name], spin.setFromAxisAngle(up, twist * part));
        }

        tilt.subVectors(velocity, before).divideScalar(Math.max(delta, 0.001));
        before.copy(velocity);
        lean.lerp(tilt.clampLength(0, 9), 1 - Math.exp(-delta * 5));
        tilt.crossVectors(up, lean).applyAxisAngle(up, -turn);
        const amount = tilt.length() * 0.022;
        if (amount > 0.001 && !firstPerson) {
            rotate(
                bones.Spine,
                spin.setFromAxisAngle(tilt.normalize(), amount)
            );
        }

        dip = Math.max(dip, clamp(impact * 0.045, 0, 0.28));
        dip = damp(dip, 0, 6, delta);
        if (onGround) plantFeet(delta);
        moveEyes(delta);
        moveMask(delta);
    }

    const shadowSize = 1.5;
    const target = new THREE.WebGLRenderTarget(512, 512, {
        depthTexture: new THREE.DepthTexture(512, 512, THREE.FloatType)
    });
    const sunCamera = new THREE.OrthographicCamera();
    const plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const toShadow = new THREE.Matrix4();
    const sunSide = new THREE.Vector3();
    const bias = new THREE.Matrix4().set(
        0.5, 0, 0, 0.5,
        0, 0.5, 0, 0.5,
        0, 0, 0.5, 0.5,
        0, 0, 0, 1
    );

    function drawShadow(renderer, sun, camera) {
        const reach = toWorld(shadowSize);
        camera.updateMatrixWorld();
        sun = sunSide.copy(sun).normalize();
        Object.assign(sunCamera, {
            left: -reach, right: reach, top: reach, bottom: -reach,
            near: 0, far: reach * 4
        });
        sunCamera.updateProjectionMatrix();
        spot.copy(group.position);
        spot.y += toWorld(0.9);
        sunCamera.position.copy(spot).addScaledVector(sun, reach * 2);
        sunCamera.lookAt(spot);
        sunCamera.updateMatrixWorld();
        const materials = meshes.map((mesh) => mesh.material);
        for (const mesh of meshes) mesh.material = plain;
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(group, sunCamera);
        meshes.forEach((mesh, i) => { mesh.material = materials[i]; });
        return toShadow.copy(bias)
            .multiply(sunCamera.projectionMatrix)
            .multiply(sunCamera.matrixWorldInverse)
            .multiply(camera.matrixWorld);
    }
    group.userData.drawShadow = drawShadow;
    group.userData.shadowMap = target.depthTexture;
    function moveMask(delta) {
        mask = damp(mask, maskUp ? 1 : 0, 9, delta);
        uniforms.mask.value = mask;
        const gaiter = meshes.find((mesh) => mesh.material.name === 'Gaiter');
        if (!gaiter) return;
        const shapes = Object.entries(gaiter.morphTargetDictionary);
        for (const [shape, i] of shapes) {
            gaiter.morphTargetInfluences[i] =
                shape === 'maskUp' ? mask : (look[shape] ?? 0) * mask;
        }
    }

    function toggleMask() {
        if (look.gaiter) maskUp = !maskUp;
    }
    const eyes = new THREE.Vector3();
    const gaze = new THREE.Vector2();

    function moveEyes(delta) {
        blinkIn -= delta;
        lookIn -= delta;
        if (blinkIn < -0.16) blinkIn = 1.5 + Math.random() * 4;
        if (lookIn < 0) {
            lookIn = 0.6 + Math.random() * 2.4;
            gaze.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.4);
        }
        const closed = blinkIn < 0 ? Math.sin(-blinkIn / 0.16 * Math.PI) : 0;
        for (const { material, ...mesh } of meshes) {
            const blink = mesh.morphTargetDictionary?.blink;
            if (blink !== undefined) mesh.morphTargetInfluences[blink] = closed;
            if (material.name !== 'Eyes') continue;
            const { offset } = material.map;
            offset.x = damp(offset.x, gaze.x * 0.12, 30, delta);
            offset.y = damp(offset.y, gaze.y * 0.12, 30, delta);
        }
    }

    function eyeOffset() {
        if (!mixer) return eyes.set(0, 1.68 * size, 0);
        read(bones.Head, eyes);
        return eyes.set(0, (eyes.y + 0.085) * size, 0);
    }
    const turnTo = (yaw) => { turn = yaw + Math.PI; };
    return { group, update, dress, eyeOffset, turnTo, toggleMask };
}