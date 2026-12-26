// Collects how long every frame is taking
export function createTiming() {
    const frames = [];

    function add(milliseconds) {
        frames.push(milliseconds);
    }

    function results() {
        let total = 0;
        for (const time of frames) {
            total += time;
        }
        const average = total / frames.length;

        const sorted = [...frames].sort((a, b) => b - a);
        const count = Math.ceil(frames.length / 100);
        let slowTotal = 0;
        for (let i = 0; i < count; i++) {
            slowTotal += sorted[i];
        }
        const slowest = slowTotal / count;

        return { average, slowest, fps: 1000 / average };
    }

    return { add, results };
}