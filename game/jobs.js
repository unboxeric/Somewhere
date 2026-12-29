import { createJobKinds, readGoal } from './jobKinds.js';
import { areas as allAreas, rules, series as allSeries } from './jobList.js';
import { rewardIcon, rewardText, sumBonuses } from './rewards.js';

const checkTime = 0.25;

function readJobs() {
    return allSeries.flatMap(({ jobs, ...line }) => jobs.map((job, i) => {
        const goal = readGoal(job, line.area);
        const isLast = i === jobs.length - 1;
        return {
            ...job, ...goal,
            id: `${line.id}-${i + 1}`, area: line.area, series: line.name,
            line: line.id, number: i + 1, of: jobs.length,
            note: job.note + rules.sign, coins: job.coins ?? 0,
            choices: job.choices?.map((choice) => ({
                ...choice, icon: rewardIcon(choice), words: rewardText(choice)
            })),
            icon: job.icon ?? rules.icons[goal.kind],
            xp: job.xp ?? (isLast ? rules.lastXp : rules.xp)
        };
    }));
}

export function createJobs(game, news = {}) {
    const { inventory, missions, counts, feet } = game;
    const list = readJobs();
    const byId = new Map(list.map((job) => [job.id, job]));
    const kinds = createJobKinds(game, (job) => news.onLate?.(job));

    const states = new Map();
    const done = new Set();
    let waiting = [];
    let picked = {};
    let bonuses = {};
    let tracked = null;
    let here = allAreas[0].name;
    let since = 0;

    const spot = { job: null, state: null, metres: Infinity, hint: '' };

    const fresh = (job) => ({
        id: job.id, now: 0, hits: [], time: 0,
        from: job.all ? 0 : counts.get(job.counter)
    });
    const isDone = (id) => done.has(id);
    const isTaken = (id) => states.has(id);
    const areas = allAreas.map(({ name, after }) => {
        const jobs = list.filter((job) => job.area === name);
        const mission = missions.list.find(({ id }) => id === after);
        return {
            name, jobs,

            opens: mission.name,
            get isOpen() {
                return missions.isDone(after)
                    || Boolean(mission.later && !missions.active());
            },
            get doneCount() {
                return jobs.reduce((sum, { id }) => sum + isDone(id), 0);
            }
        };
    });

    function board(name = here) {
        const area = areas.find((item) => item.name === name);
        if (!area?.isOpen) return [];
        const next = area.jobs.filter((job, i, jobs) => !isDone(job.id) &&
            (job.number === 1 || isDone(jobs[i - 1].id)));
        const last = [...done].map((id) => byId.get(id)).findLast(
            (job) => job.area === name
        )?.line;
        const place = ({ id, line, number }) =>
            isTaken(id) ? -1 : line === last ? 0 : number;
        return next.sort((a, b) => place(a) - place(b)).slice(0, rules.offers);
    }

    function arrive({ x, z }) {
        const away = ({ box }) => Math.hypot(box[0] - x, box[1] - z);
        here = allAreas.reduce((a, b) => away(b) < away(a) ? b : a).name;
    }

    function take(id) {
        const job = byId.get(id);
        const isOffered = job && board(job.area).includes(job);
        if (!isOffered || isTaken(id) || states.size >= rules.most) return false;
        states.set(id, fresh(job));
        if (!tracked) track(id);
        news.onTake?.();
        return true;
    }

    function drop(id) {
        const state = states.get(id);
        if (!state) return false;
        const { kind, parts } = byId.get(id);
        if (kind === 'mend') parts.slice(0, state.now).forEach((part) => inventory.add(part));
        states.delete(id);
        forget(id);
        news.onTake?.();
        return true;
    }

    function forget(id) {
        if (spot.job?.id === id) Object.assign(spot, { job: null, metres: Infinity });
        if (tracked === id) track(null);
    }

    function track(id) {
        if (id !== null && !isTaken(id)) return;
        tracked = id;
        news.onTrack?.();
    }

    function finish(job) {
        states.delete(job.id);
        done.add(job.id);
        if (job.choices) waiting.push(job.id);
        addBonuses();
        news.onDone?.(job);
        forget(job.id);
    }

    function choose(id, rewardIndex) {
        const choice = byId.get(id)?.choices?.[rewardIndex];
        if (!choice || !waiting.includes(id)) return false;
        waiting = waiting.filter((item) => item !== id);
        picked[id] = rewardIndex;
        addBonuses();
        news.onChoose?.(choice);
        return true;
    }

    function addBonuses() {
        const choices = Object.entries(picked).map(
            ([id, i]) => byId.get(id)?.choices?.[i] ?? {}
        );
        bonuses = sumBonuses([...[...done].map((id) => byId.get(id)), ...choices]);
    }

    function settle(job, state, before) {
        if (state.now >= job.total) finish(job);
        else if (!job.unit && state.now > before) news.onStep?.(job);
    }

    function update(delta) {
        since += delta;
        if (since < checkTime) return;
        spot.job = null;
        spot.metres = Infinity;
        for (const [id, state] of states) {
            const job = byId.get(id);
            const before = state.now;
            kinds.check(job, state, since);
            settle(job, state, before);
            if (isTaken(id)) findSpot(job, state);
        }
        spot.hint = spot.job ? kinds.hint(spot.job, spot.state) : '';
        since = 0;
    }

    function findSpot(job, state) {
        const metres = kinds.away(job, state);
        if (metres < spot.metres) Object.assign(spot, { job, state, metres });
    }

    function use() {
        const { job, state } = spot;
        if (!job) return 'no';
        const before = state.now;
        const result = kinds.use(job, state);
        since = checkTime;
        settle(job, state, before);
        return result;
    }
    const stateOf = (job) => states.get(job.id) ?? (isDone(job.id)
        ? { ...fresh(job), now: job.total } : fresh(job));
    const save = () => ({
        taken: [...states.values()], done: [...done], tracked, waiting, picked
    });

    function load(saved = {}) {
        states.clear();
        done.clear();
        for (const state of saved.taken ?? []) {
            if (byId.has(state.id)) states.set(state.id, { ...state, hits: [...state.hits] });
        }
        for (const id of saved.done ?? []) if (byId.has(id)) done.add(id);
        waiting = [...saved.waiting ?? []];
        picked = { ...saved.picked };
        tracked = isTaken(saved.tracked) ? saved.tracked : null;
        Object.assign(spot, { job: null, metres: Infinity, hint: '' });
        addBonuses();
    }
    return {
        list, areas, board, take, drop, isDone, isTaken, choose, track,
        save, load, arrive, update, use, spot,
        max: rules.most, total: list.length,
        get: (id) => byId.get(id) ?? null,
        bonus: (name) => bonuses[name] ?? 0,
        amount: (job) => kinds.amount(job, stateOf(job)),
        part: (job) => Math.max(0, Math.min(stateOf(job).now / job.total, 1)),

        left: (job) => job.places.filter((_, i) => !stateOf(job).hits.includes(i)),

        where: (job) => kinds.whereIs(job, stateOf(job)),
        get taken() { return [...states.keys()].map((id) => byId.get(id)); },

        get waiting() { return waiting.map((id) => byId.get(id)); },
        get here() { return here; },
        get doneCount() { return done.size; },
        get tracked() { return tracked; }
    };
}
