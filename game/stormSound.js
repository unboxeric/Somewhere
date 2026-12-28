export function createStormSound(volume = 0.6) {
    let audio = null;
    let output = null;
    let noise = null;
    const parts = {};

    function createLayer(type, pitch, swell, seconds) {
        const source = audio.createBufferSource();
        const filter = audio.createBiquadFilter();
        const waves = audio.createGain();
        const level = audio.createGain();
        const swing = audio.createOscillator();
        const depth = audio.createGain();
        source.buffer = noise;
        source.loop = true;
        filter.type = type;
        filter.frequency.value = pitch;
        waves.gain.value = 1 - swell;
        depth.gain.value = swell;
        swing.frequency.value = 1 / seconds;
        level.gain.value = 0;
        swing.connect(depth).connect(waves.gain);
        source.connect(filter).connect(waves).connect(level).connect(output);
        source.start(0, Math.random() * 2);
        swing.start();
        return level.gain;
    }

    const fade = (part, loud, seconds) =>
        parts[part].setTargetAtTime(loud, audio.currentTime, seconds / 3);

    function start() {
        audio ??= new AudioContext();
        audio.resume();
        if (!output) {
            output = audio.createGain();
            output.connect(audio.destination);
            noise = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
            const data = noise.getChannelData(0);
            let soft = 0;
            for (let i = 0; i < data.length; i++) {
                soft = soft * 0.94 + (Math.random() * 2 - 1) * 0.3;
                data[i] = soft;
            }
            parts.wind = createLayer('bandpass', 420, 0.45, 4.3);
            parts.rain = createLayer('highpass', 2600, 0.12, 2.1);
            parts.sea = createLayer('lowpass', 520, 0.42, 7.5);
        }
        output.gain.value = volume;
        fade('wind', 0.75, 1);
        fade('rain', 0.95, 1);
        fade('sea', 0.5, 1);
    }

    function burst(pitch, end, loud, seconds, wait = 0) {
        const from = audio.currentTime + wait;
        const source = audio.createBufferSource();
        const filter = audio.createBiquadFilter();
        const gain = audio.createGain();
        source.buffer = noise;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(pitch, from);
        filter.frequency.exponentialRampToValueAtTime(end, from + seconds);
        gain.gain.setValueAtTime(0.0001, from);
        gain.gain.linearRampToValueAtTime(loud, from + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, from + seconds);
        source.connect(filter).connect(gain).connect(output);
        source.start(from, Math.random());
        source.stop(from + seconds);
    }

    function thunder() {
        burst(900, 60, 1.6, 2.4, 0.25);
        burst(240, 40, 1.8, 2.9, 0.5);
    }

    function crash() {
        for (let i = 0; i < 7; i++) {
            burst(3200 - i * 300, 300, 1.4, 0.16, i * 0.08 + Math.random() * 0.05);
        }
        burst(500, 40, 2.4, 1.6);
        fade('wind', 0, 0.9);
        fade('rain', 0, 0.9);
        fade('sea', 0.55, 2.5);
    }

    function stop(seconds = 4) {
        if (!output) return;
        for (const part of Object.keys(parts)) fade(part, 0, seconds);
        setTimeout(() => audio.suspend(), seconds * 1500);
    }
    return { start, thunder, crash, stop };
}
