import { kinds as animalKinds } from '../world/animalList.js';
import { landmarks, places } from '../world/mapPlaces.js';
import { metresPerUnit, toWorld } from '../world/scale.js';
import { itemOf } from './inventory.js';
import { areas, spots, words } from './jobList.js';
import { amountOf } from './rewards.js';

// How every kind of job is measured. The kinds are explained in jobList.js.
// state is what the save keeps for one job:
// { from, now, hits, time }: now goes up to job.total
const counted = ['cut', 'eat', 'buy', 'open'];
const ways = ['walk', 'run', 'sail'];
const timed = ['watch', 'look', 'stay'];
const clicked = ['bring', 'mend', 'find'];
const names = [...counted, ...ways, ...timed, ...clicked, 'climb', 'visit'];
const units = { m: [...ways, 'climb'], s: timed };

export const inHours = ([from, to], hour) => from <= to
    ? hour >= from && hour <= to : hour >= from || hour <= to;

// A place is a name from spots or mapPlaces.js, 'box', or [x, z, metres]
export function placeOf(name, area, metres = 10) {
    if (name === 'box') name = areas.find((item) => item.name === area).box;
    const [x, z, radius = metres] = Array.isArray(name) ? name : spots[name] ?? [];
    if (x !== undefined) return { x, z, radius };
    const place = places.find((item) => item.name === name)
        ?? landmarks.find(({ type }) => type === name);
    return { x: place.x, z: place.z, radius: Math.max(place.open * 0.6 || 0, metres) };
}

// Everything the engine must know about a job, from the words in jobList.js
export function readGoal(job, area) {
    const kind = names.find((name) => job[name] !== undefined);
    const goal = job[kind];
    const unit = Object.keys(units).find((name) => units[name].includes(kind)) ?? '';
    const needs = kind === 'bring' || kind === 'mend' ? goal : null;
    const parts = Object.entries(needs ?? {}).flatMap(
        ([id, amount]) => new Array(amount).fill(id)
    );
    const at = {
        visit: job.visit, find: job.at, bring: [job.to], mend: [job.at],
        stay: [job.stay], look: job.from && [job.from], watch: job.at && [job.at]
    }[kind] ?? [];
    const total = {
        climb: goal, bring: 1, mend: parts.length, visit: at.length, find: at.length
    }[kind] ?? (ways.includes(kind) ? goal
        : timed.includes(kind) ? job.seconds ?? 5 : job.count ?? 1);
    return {
        kind, unit, total, needs, parts,
        counter: ways.includes(kind) ? kind : `${kind} ${goal}`,
        places: at.map((name) => clicked.includes(kind)
            ? { ...placeOf(name, area), radius: 1.2 } : placeOf(name, area)),
        target: kind === 'look' ? placeOf(goal, area) : null
    };
}

export function createJobKinds(game, onLate) {
    const { feet, inventory, counts, animals, camera, exploration, clock, ground } = game;
    const isRiding = () => exploration.play.vehicle !== null;
    const metresTo = ({ x, z }) => Math.hypot(x - feet.x, z - feet.z) * metresPerUnit;
    const open = (job) => !job.hours || inHours(job.hours, clock.hour);
    const isNear = ({ places: [place] }) => !place || metresTo(place) < place.radius;

    // The middle of the picture. angle is in degrees
    function sees(x, y, z, angle) {
        if (!game.spyglass.isOn) return false;
        const e = camera.matrixWorld.elements;
        const dx = x - camera.position.x;
        const dy = y - camera.position.y;
        const dz = z - camera.position.z;
        const ahead = -(dx * e[8] + dy * e[9] + dz * e[10]);
        return ahead > Math.hypot(dx, dy, dz) * Math.cos(angle * Math.PI / 180);
    }

    // Is one of these animals near, or in the spyglass?
    function findsAnimal({ watch, near = 14, glass }) {
        for (const { kind, animals: group } of animals.homes) {
            if (kind !== animalKinds[watch]) continue;
            for (const a of group) {
                if (!a.here) continue;
                if (glass ? sees(a.x, a.y, a.z, 3.5) : metresTo(a) < near) return true;
            }
        }
        return false;
    }

    function isRight(job) {
        if (!open(job) || !isNear(job)) return false;
        if (job.kind === 'stay') return true;
        if (job.kind === 'look') {
            const { x, z } = job.target;
            return sees(x, Math.max(ground.heightAt(x, z), 0) + toWorld(5), z, 4);
        }
        const calm = job.glass || counts.pace < (isRiding() ? 1.5 : 0.4);
        return calm && findsAnimal(job);
    }

    function visit(job, state, seconds) {
        if (job.seconds && state.now > 0) {
            state.time += seconds;
            if (state.time > job.seconds) {
                Object.assign(state, { now: 0, time: 0, hits: [] });
                onLate(job);
            }
        }
        if (isRiding() !== (job.by === 'boat')) return;
        const up = (feet.y - ground.heightAt(feet.x, feet.z)) * metresPerUnit;
        job.places.forEach((place, i) => {
            if (state.hits.includes(i) || (job.inOrder && i !== state.now)) return;
            if (metresTo(place) > place.radius || up < (job.high ?? -Infinity)) return;
            state.hits.push(i);
            state.now++;
        });
    }

    // Look at the player and change state.now
    function check(job, state, seconds) {
        const { kind } = job;
        if (counted.includes(kind) || ways.includes(kind)) {
            state.now = counts.get(job.counter) - state.from;
        } else if (kind === 'climb') {
            if (!isRiding()) state.now = Math.max(state.now, feet.y * metresPerUnit);
        } else if (kind === 'visit') {
            visit(job, state, seconds);
        } else if (timed.includes(kind)) {
            state.now = Math.max(0, state.now + (isRight(job) ? seconds : -seconds));
        }
    }

    // The place that is next and nearest, or null
    function whereIs(job, state) {
        let best = null;
        job.places.forEach((place, i) => {
            if (state.hits.includes(i) || (job.inOrder && i !== state.now)) return;
            if (!best || metresTo(place) < metresTo(best)) best = place;
        });
        return best;
    }

    // Metres to the thing that E can use now
    function away(job, state) {
        const place = whereIs(job, state);
        if (!place) return Infinity;
        const metres = metresTo(place);

        // Without the things, E at the orange box still opens the box
        if (job.to === 'box' && !has(job, state)) return Infinity;
        if (clicked.includes(job.kind)) {
            return isRiding() === (job.by === 'boat') ? metres - place.radius : Infinity;
        }

        // "Wait for the sunset". "Get out" of the boat is more important
        const waits = job.hours && metres < place.radius && !open(job);
        return waits && !(isRiding() && game.boat?.canLand) ? 2.3 : Infinity;
    }

    // You need everything before you begin
    const has = (job, { now }) => now > 0
        ? inventory.count(job.parts[now]) > 0 : inventory.has(job.needs);

    // The words for the hours of a job
    const timeOf = (job) => words.times.find(([hour]) => job.hours[0] < hour);

    function hint(job, state) {
        if (job.kind === 'find') return job.press ?? words.take;
        if (!job.needs) {
            return words.wait + timeOf(job)[1];
        }
        const next = itemOf(job.parts[state.now]).name.toLowerCase();
        const list = state.now > 0 ? `1 ${next}` : Object.entries(job.needs)
            .map(([id, amount]) => amountOf(id, amount)).join(' + ');
        if (!has(job, state)) return words.needs + list;
        if (job.kind === 'bring') return words.give + list;
        return `${words.use}${next}  ${state.now} / ${job.total}`;
    }

    // E: gives back 'bring', 'mend', 'find', 'wait' or 'no'
    function use(job, state) {
        if (job.kind === 'find') {
            state.hits.push(job.places.indexOf(whereIs(job, state)));
            state.now++;
            return 'find';
        }
        if (!job.needs) return 'wait';
        if (!has(job, state)) return 'no';
        const parts = job.kind === 'mend' ? [job.parts[state.now]] : job.parts;
        for (const id of parts) inventory.remove(id);
        state.now++;
        return job.kind;
    }

    function distance(job, state) {
        const place = whereIs(job, state);
        const metres = place ? metresTo(place) : 0;
        if (metres < (place?.radius ?? 0) + 3) return '';
        if (job.kind === 'find') {
            return metres < 60 ? words.close : `${Math.round(metres / 50) * 50} m`;
        }
        if (metres > 1000) return `${(metres / 1000).toFixed(1)} km`;
        return `${metres > 100 ? Math.round(metres / 10) * 10 : Math.round(metres)} m`;
    }

    // Short words behind the text: '2 / 5', '320 / 800 m', '1 / 3 · 240 m'
    function amount(job, state) {
        const { total, unit } = job;
        const now = Math.min(Math.floor(state.now), total);
        if (unit === 'm') return `${now} / ${total} m`;
        if (unit === 's' && now > 0) return `${now} / ${total} s`;
        if ((job.glass || job.target) && !inventory.count('spyglass')) return words.glass;
        const list = [
            total > 1 && !unit && `${now} / ${total}`, distance(job, state),
            !open(job) && timeOf(job)[2]
        ];
        if (job.kind === 'visit' && job.seconds) {
            list.push(`${Math.ceil(job.seconds - state.time)} s`);
        }
        return list.filter(Boolean).join(' · ');
    }
    return { check, whereIs, away, hint, use, amount };
}
