const seconds = 3.5;

export function createWaiting(clock, setHour) {
    let left = 0;
    let goal = 0;
    let speed = 0;

    function until(hour) {
        goal = hour;
        left = seconds;
        speed = ((hour - clock.hour + 24) % 24) / seconds;
    }

    function update(delta) {
        if (left <= 0) return;
        left -= delta;
        if (left <= 0) setHour(goal % 24);
        else clock.hour = (clock.hour + speed * delta) % 24;
    }
    return { until, update, stop() { left = 0; }, get isOn() { return left > 0; } };
}
