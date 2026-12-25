import * as THREE from 'three';
import { size } from './terrain.js';


export function createOcean(waterDistance, detail, sunPosition) {
    const geometry = new THREE.PlaneGeometry(1500, 1500);

    const material = new THREE.ShaderMaterial({
        uniforms: {
            coast: { value: waterDistance },
            grain: { value: detail },
            sun: { value: sunPosition },
            time: { value: 0 },
            islandSize: { value: size },
            gridSize: { value: waterDistance.image.width }
        },

        vertexShader: `
            varying vec3 world;

            void main() {
                world = (modelMatrix * vec4(position, 1.0)).xyz;

                gl_Position = projectionMatrix
                    * viewMatrix
                    * vec4(world, 1.0);
            }
        `,

        fragmentShader: `
            uniform sampler2D coast;
            uniform sampler2D grain;

            uniform vec3 sun;
            uniform float time;
            uniform float islandSize;
            uniform float gridSize;

            varying vec3 world;

            void main() {
                vec2 p = world.xz;
                vec2 uv = p / islandSize + 0.5;

                // Distance from the coastline
                vec2 coastUV = (uv * (gridSize - 1.0) + 0.5) / gridSize;

                float distanceToLand = texture2D(coast, coastUV).r;
                distanceToLand *= 127.5 * islandSize / (gridSize - 1.0);


                // Break up the water colours
                float reef = texture2D(grain, p * 0.044).r - 0.78;
                float coral = texture2D(grain, p * 0.26).r - 0.78;


                // Shape the lagoon around the island
                vec2 lagoon = (p - vec2(1.0, -6.0)) / vec2(22.0, 28.0);

                lagoon.x -= 0.19 * lagoon.y;

                float radius = length(lagoon)
                    + reef * 0.085
                    + coral * 0.022;

                float shelf = 1.0 - smoothstep(
                    0.98, 1.09, radius
                );

                float shallow = 1.0 - smoothstep(
                    0.1,
                    4.8,
                    distanceToLand * (1.0 + reef + coral * 0.5)
                );

                float rim = 1.0 - smoothstep(
                    0.0,
                    0.115,
                    abs(radius - 0.965)
                );


                // Water colours
                vec3 deepBlue = vec3(0.003, 0.042, 0.103);
                vec3 lagoonBlue = vec3(0.004, 0.19, 0.25);
                vec3 turquoise = vec3(0.061, 0.64, 0.55);
                vec3 shoreline = vec3(0.49, 0.83, 0.68);

                vec3 water = mix(deepBlue, lagoonBlue, shelf);

                water = mix(
                    water,
                    turquoise,
                    max(shallow, rim * 0.82)
                );

                water = mix(
                    water,
                    shoreline,
                    1.0 - smoothstep(0.04, 0.83, distanceToLand)
                );

                water *= 1.0 + (reef + coral * 0.7)
                    * max(shallow, shelf) * 0.83;


                // Move the ripples in different directions
                vec2 ripple = p + vec2(reef, coral) * 0.34;
                vec2 drift = time * vec2(0.018, 0.009);

                float waveA = texture2D(
                    grain,
                    ripple * vec2(0.24, 0.76) + drift
                ).r - 0.78;

                float waveB = texture2D(
                    grain,
                    ripple.yx * vec2(0.43, 0.12) - drift
                ).r - 0.78;

                vec3 normal = normalize(vec3(
                    waveA * 0.29,
                    1.0,
                    waveB * 0.32
                ));


                // Sunlight and reflections
                vec3 viewDir = normalize(cameraPosition - world);

                float facing = clamp(
                    dot(viewDir, normal),
                    0.0,
                    1.0
                );

                float shine = max(
                    0.0,
                    dot(reflect(-sun, normal), viewDir)
                );

                float fresnel = pow(1.0 - facing, 4.0);

                vec3 skyColor = vec3(0.38, 0.67, 0.88);

                water = mix(
                    water,
                    skyColor,
                    0.025 + 0.72 * fresnel
                );

                water += vec3(1.0, 0.91, 0.72) * (
                    pow(shine, 210.0) * 2.2 +
                    pow(shine, 18.0) * 0.11
                );


                // Foam near beaches and the reef
                float beachFoam = 1.0 - smoothstep(
                    0.02,
                    0.19,
                    distanceToLand
                );

                float reefFoam = shelf
                    * smoothstep(0.93, 1.03, radius)
                    * smoothstep(0.05, 0.26, waveA + waveB);

                float foam = beachFoam + reefFoam;

                water += vec3(0.58, 0.78, 0.76) * foam * 0.64;


                // Fade into the horizon
                float fog = smoothstep(
                    70.0,
                    310.0,
                    distance(cameraPosition, world)
                );

                water = mix(
                    water,
                    vec3(0.68, 0.84, 0.96),
                    fog
                );

                gl_FragColor = vec4(water, 1.0);

                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `
    });

    const ocean = new THREE.Mesh(geometry, material);

    ocean.rotation.x = -Math.PI / 2;

    return ocean;
}