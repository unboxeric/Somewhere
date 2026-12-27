import { onChange, settings } from '../world/settings.js';
import { clock } from './daytime.js';

export function createQuality(parts) {
    const {
        camera, effects, lighting, sky, daytime, canopy, grass, stats, resize
    } = parts;
    const last = {};

    function whenNew(names, action) {
        const now = names.map((name) => settings[name]).join();
        if (last[names] === now) return;
        last[names] = now;
        action();
    }

    function apply() {
        effects.setBloom(settings.bloom);
        effects.setGrading(settings.grading);
        effects.setAntialiasing(settings.edgeFilter);
        stats.dom.style.display = settings.showFps ? 'block' : 'none';
        clock.paused = !settings.timeMoves;
        clock.minutesPerDay = settings.dayLength;
        if (!settings.grass) grass.mesh.visible = false;
        whenNew(['resolution'], resize);
        whenNew(['fieldOfView'], useFieldOfView);
        whenNew(['smoothEdges'], () => {
            effects.setSmoothEdges(settings.smoothEdges);
        });
        whenNew(['shadows'], () => lighting.setShadows(settings.shadows));
        whenNew(['canopyShade'], () => {
            canopy.setStrength(settings.canopyShade ? 0.85 : 0);
        });
        whenNew(['clouds'], () => {
            const real = ['low', 'high'].includes(settings.clouds);
            effects.setClouds(real ? settings.clouds : 'off');
            sky.setClouds(settings.clouds === 'simple');

            daytime.skip(0);
        });
        whenNew([
            'cornerShade', 'contactShadows', 'sunRays',
            'reflections', 'cloudShadows', 'haze'
        ], () => effects.setFeatures({
            CORNER_SHADE: settings.cornerShade,
            CONTACT_SHADOWS: settings.contactShadows,
            SUN_RAYS: settings.sunRays,
            REFLECTIONS: settings.reflections,
            CLOUD_SHADOWS: settings.cloudShadows,
            HAZE: settings.haze
        }));
    }

    function useFieldOfView() {
        camera.fov = settings.fieldOfView;
        camera.updateProjectionMatrix();
    }
    onChange(apply);
    apply();
    return { useFieldOfView };
}