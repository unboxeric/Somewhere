import { skipHint } from './words.js';
import './introScreen.css';

const drops = 260;

export function createIntroScreen() {
    const root = document.createElement('div');
    const rain = document.createElement('canvas');
    const parts = {};
    root.className = 'intro';
    root.hidden = true;
    root.append(rain);
    for (const name of ['lids', 'bars', 'skip']) {
        parts[name] = document.createElement('div');
        parts[name].className = name;
        root.append(parts[name]);
    }
    parts.skip.textContent = skipHint;

    const flash = document.createElement('div');
    flash.className = 'intro-flash';
    flash.hidden = true;
    document.body.append(flash, root);
    const pen = rain.getContext('2d');
    const falling = Array.from({ length: drops }, () => ({
        x: Math.random(), y: Math.random(), near: 0.4 + Math.random() * 0.6
    }));
    const shown = {};

    function set(name, value) {
        const text = value.toFixed(3);
        if (shown[name] === text) return;
        shown[name] = text;
        if (name === 'flash') flash.style.opacity = text;
        else root.style.setProperty(`--${name}`, text);
    }

    function drawRain(delta, strength) {
        rain.hidden = strength <= 0;
        if (rain.hidden) return;
        const { innerWidth: width, innerHeight: height } = window;
        if (rain.width !== width || rain.height !== height) {
            rain.width = width;
            rain.height = height;
        }
        pen.clearRect(0, 0, width, height);
        pen.strokeStyle = `rgb(200 220 235 / ${0.3 * strength})`;
        pen.lineWidth = 1.2;
        pen.beginPath();
        for (const drop of falling) {
            drop.y += delta * 2.6 * drop.near;
            drop.x -= delta * 0.9 * drop.near;
            if (drop.y > 1.1) {
                drop.y = -0.1;
                drop.x = Math.random() * 1.4;
            }
            const x = drop.x * width;
            const y = drop.y * height;
            pen.moveTo(x, y);
            pen.lineTo(x + 0.028 * height * drop.near, y - 0.08 * height * drop.near);
        }
        pen.stroke();
    }

    function show() {
        root.hidden = flash.hidden = false;
    }

    function hide() {
        root.hidden = flash.hidden = true;
    }
    return { set, drawRain, show, hide };
}
