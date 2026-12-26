import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const nightSky = `
    vec3 cloudGlow = vec3(0.0);
    {
        float up = max(direction.y, 0.0);
        float height = vSunDirection.y;
        float dusk =
            smoothstep(-0.27, -0.03, height) *
            (1.0 - smoothstep(0.02, 0.2, height));
        vec2 sunSide = normalize(vSunDirection.xz + 0.0001);
        vec2 viewSide = normalize(direction.xz + 0.0001);
        float toward = dot(sunSide, viewSide) * 0.5 + 0.5;
        toward *= toward;
        texColor += dusk * (
            vec3(0.95, 0.27, 0.05) * exp(-up * 13.0) * toward * 1.1 +
            vec3(0.62, 0.17, 0.20) * exp(-up * 5.0) * (0.12 + toward * 0.5) +
            vec3(0.05, 0.09, 0.24) * exp(-up * 1.1)
        );
        float night = 1.0 - smoothstep(-0.2, -0.03, height);
        texColor += night * mix(
            vec3(0.012, 0.022, 0.052),
            vec3(0.030, 0.050, 0.090),
            exp(-up * 5.0)
        );

        // Stars turn around the south pole of the sky
        vec3 fixedSky = starTurn * direction;
        vec3 place = fixedSky * 130.0;
        vec3 cell = floor(place);
        float chance = hash(cell.xy + cell.z * 37.0);
        vec3 middle = cell + 0.5 + 0.28 * (vec3(
            hash(cell.yz + cell.x * 17.0),
            hash(cell.zx + cell.y * 29.0),
            hash(cell.xy + cell.z * 53.0)
        ) * 2.0 - 1.0);
        float away = length(place - middle);
        float size = max(pixelAngle * 130.0 * 0.95, 0.075);
        float star = step(0.93, chance)
            * (1.0 - smoothstep(0.0, size, away));
        float power = fract(chance * 713.0);
        power = 0.12 + power * power * power * power * 2.2;

        // The Milky Way is a faint band of dust
        float band = exp(-pow(dot(fixedSky, vec3(0.42, 0.36, 0.83)) * 4.2, 2.0));
        float dust =
            vnoise(fixedSky.xy * 5.0 + fixedSky.z * 3.0) * 0.5 +
            vnoise(fixedSky.yz * 13.0 - fixedSky.x * 7.0) * 0.3 + 0.5;
        float clear = night * showSunDisc * smoothstep(0.0, 0.22, direction.y);
        texColor += clear * (
            star * power * mix(
                vec3(1.0, 0.82, 0.62),
                vec3(0.72, 0.85, 1.0),
                fract(chance * 97.0)
            ) * 2.4 +
            band * dust * dust * vec3(0.030, 0.034, 0.050)
        );

        // Full moon with dark plains and a soft glow
        const float moonSize = 0.0105;
        vec3 across = normalize(cross(vec3(0.0, 1.0, 0.0), moonPosition));
        vec3 along = cross(moonPosition, across);
        vec2 face = vec2(
            dot(direction, across),
            dot(direction, along)
        ) / moonSize;
        float moonCos = dot(direction, moonPosition);
        float moonAngle = moonCos > 0.95
            ? length(face) * moonSize
            : acos(clamp(moonCos, -1.0, 1.0));
        float plains =
            vnoise(face * 1.5 + 4.0) * 0.6 +
            vnoise(face * 3.7 + 9.0) * 0.4;
        float disc = 1.0 - smoothstep(
            moonSize - pixelAngle,
            moonSize,
            moonAngle
        );
        disc *= smoothstep(-0.004, 0.004, direction.y);
        vec3 surface = vec3(1.0, 0.96, 0.88)
            * (0.78 + smoothstep(-0.25, 0.3, plains) * 0.5);
        surface *= mix(
            vec3(1.0, 0.55, 0.28),
            vec3(1.0),
            smoothstep(0.0, 0.3, moonPosition.y)
        );
        float glow =
            exp(-moonAngle * 26.0) * 0.16 +
            exp(-moonAngle * 6.0) * 0.035;
        texColor = mix(
            texColor,
            surface * 3.6,
            disc * showSunDisc * smoothstep(0.1, -0.05, height)
        );
        texColor += night * glow * vec3(0.55, 0.7, 1.0)
            * smoothstep(-0.05, 0.05, moonPosition.y);
        cloudGlow =
            dusk * mix(
                vec3(0.10, 0.08, 0.15),
                vec3(0.85, 0.24, 0.13),
                toward * exp(-up * 2.5)
            ) +
            night * vec3(0.030, 0.040, 0.066)
                * (1.0 + 3.0 * exp(-moonAngle * 4.0));
    }
`;

export function createSky(scene, renderer) {
    const sky = new Sky();
    sky.scale.setScalar(600);
    const uniforms = sky.material.uniforms;
    uniforms.brightness = { value: new THREE.Color(0.36, 0.44, 0.53) };
    uniforms.moonPosition = { value: new THREE.Vector3(0, -1, 0) };
    uniforms.starTurn = { value: new THREE.Matrix3() };
    sky.material.fragmentShader = sky.material.fragmentShader
        .replace(
            'uniform float time;',
            `
            uniform float time;
            uniform vec3 brightness;
            uniform vec3 moonPosition;
            uniform mat3 starTurn;
            `
        )
        .replace(
            '// Volumetric Cloud Slab',
            nightSky
        )
        .replace(
            'vec3 cloudColor = ( skyAmbientTop * heightBounce + sunColor * scatter ) * dayFactor;',
            `
            vec3 cloudColor =
                ( skyAmbientTop * heightBounce + sunColor * scatter ) * dayFactor +
                cloudGlow * heightBounce;
            `
        )
        .replace(
            'gl_FragColor = vec4( texColor, 1.0 );',
            `
            float grey = dot( brightness, vec3( 0.333 ) );
            float low = min( texColor.r, min( texColor.g, texColor.b ) );
            float high = max( texColor.r, max( texColor.g, texColor.b ) );
            float air = smoothstep( 0.04, 0.3, 1.0 - low / max( high, 0.001 ) );
            gl_FragColor = vec4(
                texColor * mix( vec3( grey ), brightness, air ),
                1.0
            );
            `
        );
    const sunPosition = new THREE.Vector3(0.45, 0.6, -0.6).normalize();
    uniforms.sunPosition.value.copy(sunPosition);
    uniforms.rayleigh.value = 1.2;
    uniforms.mieCoefficient.value = 0.003;
    uniforms.mieDirectionalG.value = 0.82;
    uniforms.absorptionScale.value = 1;
    uniforms.showSunDisc.value = 1;
    uniforms.sunSize.value = 1;
    uniforms.cloudCoverage.value = 0.35;
    uniforms.cloudDensity.value = 0.45;
    uniforms.cloudElevation.value = 0.55;
    uniforms.cloudScale.value = 0.0002;
    uniforms.cloudSpeed.value = 0.00002;
    scene.add(sky);
    const skyScene = new THREE.Scene();
    const generator = new THREE.PMREMGenerator(renderer);
    let environmentMap = null;

    function photograph() {
        const parent = sky.parent;
        const previous = environmentMap;
        skyScene.add(sky);

        // The sun light already covers the sun. Its disc is bright
        // enough to overflow the capture and turn the land black.
        uniforms.showSunDisc.value = 0;
        environmentMap = generator.fromScene(
            skyScene,
            0.04,
            0.1,
            1400,
            { size: 128 }
        );
        uniforms.showSunDisc.value = 1;
        if (parent) parent.add(sky);
        scene.environment = environmentMap.texture;
        previous?.dispose();
    }

    function setTime(sun, moon, turn, air) {
        sunPosition.copy(sun);
        uniforms.sunPosition.value.copy(sun);
        uniforms.moonPosition.value.copy(moon);
        uniforms.starTurn.value.setFromMatrix4(turn);
        uniforms.brightness.value.copy(air);
    }

    function update(time) {
        uniforms.time.value = time;
    }

    function dispose() {
        scene.remove(sky);
        scene.environment = null;
        generator.dispose();
        environmentMap?.dispose();
        sky.dispose();
    }

    return {
        sky,
        sunPosition,
        setTime,
        photograph,
        update,
        dispose
    };
}