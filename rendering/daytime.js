import * as THREE from 'three';

const { degToRad, smoothstep, lerp } = THREE.MathUtils;

export const clock = {
    // 0 is midnight and 12 is noon
    hour: 9.2,

    // One full day takes this many real minutes
    minutesPerDay: 24,
    paused: false
};

const latitude = degToRad(-16.5);
const season = degToRad(10);
const sunStrength = 3.7;
const moonStrength = 0.85;
const moods = [
    // Night
    {
        height: -14, sun: 0xff6a2a, sky: 0x66799c, ground: 0x343c42,
        fill: 1.45, haze: 0x1b2a40, air: [0.42, 0.43, 0.46], exposure: 1.45
    },
    // Low light
    {
        height: -5, sun: 0xff6a2a, sky: 0x6f82b4, ground: 0x4a4648,
        fill: 1.45, haze: 0x57607f, air: [0.44, 0.42, 0.45], exposure: 1.4
    },
    // Sunset
    {
        height: 1, sun: 0xff7b38, sky: 0xcdb3b0, ground: 0x6d5a4c,
        fill: 1.25, haze: 0xb98f7c, air: [0.46, 0.42, 0.44], exposure: 1.15
    },
    // Golden 
    {
        height: 9, sun: 0xffb272, sky: 0xd9d3d0, ground: 0x857355,
        fill: 1.1, haze: 0xc9bdb0, air: [0.42, 0.43, 0.48], exposure: 0.92
    },
    // Morning - afternoon
    {
        height: 26, sun: 0xfff1dc, sky: 0xd6e4ee, ground: 0x8d8259,
        fill: 0.72, haze: 0xb9d2e0, air: [0.15, 0.36, 0.64], exposure: 0.78
    },
    // The sun is high
    {
        height: 60, sun: 0xfff6e8, sky: 0xd6e4ee, ground: 0x8d8259,
        fill: 0.66, haze: 0xa9c9de, air: [0.05, 0.17, 0.4], exposure: 0.72
    }
].map((mood) => ({
    ...mood,
    sun: new THREE.Color(mood.sun),
    sky: new THREE.Color(mood.sky),
    ground: new THREE.Color(mood.ground),
    haze: new THREE.Color(mood.haze),
    air: new THREE.Color(...mood.air)
}));

function findSun(hour, target) {
    const turn = degToRad((hour - 12) * 15);
    const east = -Math.cos(season) * Math.sin(turn);
    const up =
        Math.sin(latitude) * Math.sin(season) +
        Math.cos(latitude) * Math.cos(season) * Math.cos(turn);
    const north =
        Math.cos(latitude) * Math.sin(season) -
        Math.sin(latitude) * Math.cos(season) * Math.cos(turn);
    return target.set(east, up, -north).normalize();
}

export function createDaytime(scene, sky, lighting, ocean) {
    const sun = new THREE.Vector3();
    const moon = new THREE.Vector3();
    const pole = new THREE.Vector3(
        0,
        Math.sin(latitude),
        -Math.cos(latitude)
    );
    const now = {
        sun: new THREE.Color(),
        sky: new THREE.Color(),
        ground: new THREE.Color(),
        haze: new THREE.Color(),
        air: new THREE.Color(),
        fill: 0,
        exposure: 0
    };
    const light = new THREE.Color();

    const shade = new THREE.Color(0xf0e6d2);
    const shadeStrength = 1.1;
    const moonColor = new THREE.Color(0xb4c8ee);
    const turn = new THREE.Matrix4();
    let photographed = Infinity;

    function blendMoods(height) {
        let i = 0;
        while (i < moods.length - 2 && height > moods[i + 1].height) i++;
        const a = moods[i];
        const b = moods[i + 1];
        const amount = smoothstep(height, a.height, b.height);
        for (const name of ['sun', 'sky', 'ground', 'haze', 'air']) {
            now[name].lerpColors(a[name], b[name], amount);
        }
        now.fill = lerp(a.fill, b.fill, amount);
        now.exposure = lerp(a.exposure, b.exposure, amount);
    }

    function apply() {
        findSun(clock.hour, sun);
        moon.copy(sun).negate();
        const height = THREE.MathUtils.radToDeg(Math.asin(sun.y));
        blendMoods(height);

        // Only one of them lights the island. Both are dark when they swap.
        const day = height > -1;
        const strength = day
            ? sunStrength * smoothstep(height, -1, 15)
            : moonStrength * smoothstep(-height, 1, 14);
        const color = day ? now.sun : moonColor;
        const source = day ? sun : moon;
        lighting.setSun(source, color, strength);
        const warm = smoothstep(height, 0, 26);
        lighting.skyLight.color.copy(now.sky).lerp(shade, warm);
        lighting.skyLight.groundColor.copy(now.ground);
        lighting.skyLight.intensity =
            now.fill * (1 + warm * shadeStrength);
        lighting.setExposure(now.exposure);
        scene.fog.color.copy(now.haze);
        turn.makeRotationAxis(pole, degToRad(clock.hour * 15));
        sky.setTime(sun, moon, turn, now.air);
        const uniforms = ocean.material.uniforms;
        light.copy(color).multiplyScalar(strength / sunStrength);
        uniforms.sun.value.copy(source);
        uniforms.sunlight.value.copy(light);
        uniforms.skylight.value
            .copy(now.sky)
            .multiplyScalar(now.fill)
            .lerp(light, 0.45)
            .multiplyScalar(lerp(0.55, 1, smoothstep(height, -13, -1)));
        const step = Math.abs(height) < 16 ? 0.8 : 5;
        if (Math.abs(height - photographed) > step) {
            photographed = height;
            sky.photograph();
            ocean.userData.photographSky();
        }
    }

    function update(delta) {
        if (clock.paused) return;
        const seconds = Math.min(delta, 0.1);
        clock.hour += seconds * 24 / (clock.minutesPerDay * 60);
        clock.hour %= 24;
        apply();
    }

    function skip(hours) {
        clock.hour = (clock.hour + hours + 24) % 24;
        photographed = Infinity;
        apply();
    }

    function label() {
        const minutes = Math.floor(clock.hour * 60);
        const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
        const rest = String(minutes % 60).padStart(2, '0');
        return `${hours}:${rest}${clock.paused ? ' · paused' : ''}`;
    }
    apply();
    return { update, skip, label };
}