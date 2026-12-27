// Short messages as hints on your screen

export function createHints() {
    const line = document.createElement('div');
    line.style.cssText = `
        position: fixed; left: 50%; bottom: 12%; transform: translateX(-50%);
        color: #fff; font: 600 17px system-ui; letter-spacing: 0.02em;
        text-shadow: 0 1px 6px #000c; pointer-events: none;
        opacity: 0; transition: opacity 0.3s; text-align: center;
    `;
    document.body.appendChild(line);
    let until = 0;
    let lastPlace = null;

    function say(text, seconds = 3) {
        line.textContent = text;
        line.style.opacity = 1;
        until = performance.now() + seconds * 1000;
    }

    function onChest({ detail }) {
        say(`You found ${detail.find}`, 4);
    }
    window.addEventListener('chest', onChest);

    function update(places, feet) {
        if (performance.now() < until) return;
        const place = places.placeAt(feet);
        if (place && place !== lastPlace) {
            lastPlace = place;
            say(place.name, 3.5);
            return;
        }
        lastPlace = place ?? null;
        const near = places.nearestChest(feet);
        if (near) line.textContent = 'E · Open the chest';
        line.style.opacity = near ? 1 : 0;
    }

    function hide() {
        line.style.opacity = 0;
        until = 0;
        lastPlace = null;
    }

    function dispose() {
        window.removeEventListener('chest', onChest);
        line.remove();
    }
    return { say, update, hide, dispose };
}