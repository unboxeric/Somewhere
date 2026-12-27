import * as THREE from 'three';
import { createHints } from './hints.js';
import { createPlayer } from './player.js';
import { toWorld, worldSize } from './scale.js';
import { change, settings } from './settings.js';

// How the player moves 
const player = {
    eyeHeight: 1.68,
    walkSpeed: 1.8,
    runSpeed: 5.2,
    speedUp: 5,
    slowDown: 8,
    jumpSpeed: 4.2,
    gravity: 11,
    steepest: 1.2,
    deepest: 1.1,
    mouseSpeed: 0.002
};

// 3rd person
const behind = {
    distance: 3.4,
    closest: 1.6,
    furthest: 9,
    height: 1.52,
    side: 0.42,
    aboveGround: 0.3
};

export function createExploration(
    camera, controls, renderer, terrain, places, rocks, solidTrees
) {
    const canvas = renderer.domElement;
    const heights = terrain.geometry.attributes.position;
    const cells = 768;
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const direction = new THREE.Vector3();
    const forward = new THREE.Vector3();
    const next = new THREE.Vector3();
    const right = new THREE.Vector3();
    const velocity = new THREE.Vector3();
    const feet = new THREE.Vector3();
    const rotation = new THREE.Euler(0, 0, 0, 'YXZ');
    const savedPosition = new THREE.Vector3();
    const savedTarget = new THREE.Vector3();
    const keys = new Set();
    let active = false;

    // True while the browser decides if the game may use the mouse
    let asking = false;
    let flying = false;
    let onGround = true;
    let fallSpeed = 0;
    let impact = 0;
    let pullBack = 0;
    let distance = behind.distance;
    const eye = new THREE.Vector3(0, player.eyeHeight, 0);
    const pivot = new THREE.Vector3();
    const spot = new THREE.Vector3();
    const lastFeet = new THREE.Vector3();
    const speed = new THREE.Vector3();
    const body = createPlayer(terrain.parent, floorAt);
    const hints = createHints();

    // Height of the ground or the sea floor
    function heightAt(x, z) {
        const u = (x / worldSize + 0.5) * cells;
        const v = (z / worldSize + 0.5) * cells;
        const column = Math.floor(u);
        const row = Math.floor(v);
        if (column < 0 || row < 0 || column >= cells || row >= cells) {
            return -Infinity;
        }
        const s = u - column;
        const t = v - row;
        const a = row * (cells + 1) + column;
        const b = a + cells + 1;
        const left = heights.getY(b);
        const top = heights.getY(a + 1);

        if (s + t < 1) {
            const corner = heights.getY(a);
            return corner + (top - corner) * s + (left - corner) * t;
        }
        const corner = heights.getY(b + 1);
        return corner + (left - corner) * (1 - s) + (top - corner) * (1 - t);
    }

    function floorAt(x, z) {
        return places.floorAt(x, z, feet.y, heightAt(x, z));
    }

    function stand(x, z) {
        feet.set(x, heightAt(x, z), z);
        velocity.set(0, 0, 0);
        fallSpeed = 0;
        onGround = true;
        flying = false;
        lastFeet.copy(feet);
        camera.position.copy(feet);
        camera.position.y += toWorld(player.eyeHeight);
    }

    function enter() {
        if (active) return;
        savedPosition.copy(camera.position);
        savedTarget.copy(controls.target);
        controls.enabled = false;
        rotation.setFromQuaternion(camera.quaternion, 'YXZ');
        active = true;
        lockMouse();
    }

    async function lockMouse() {
        if (asking || document.pointerLockElement === canvas) return;
        asking = true;
        try {
            await canvas.requestPointerLock();
        } catch {
            setTimeout(lockAgain, 1300);
        }
        asking = false;
    }

    async function lockAgain() {
        if (!active || document.pointerLockElement === canvas) return;
        try {
            await canvas.requestPointerLock();
        } catch {
            hints.say('Click to look around', 5);
        }
    }

    function startAt({ x, z, lookX, lookZ }) {
        enter();
        stand(x, z);
        rotation.y = Math.atan2(x - lookX, z - lookZ);
        lookAhead();
        body.turnTo(rotation.y);
    }

    function exit() {
        active = false;
        body.group.visible = false;
        hints.hide();
        keys.clear();
        if (document.pointerLockElement === canvas) {
            document.exitPointerLock();
        }
        camera.position.copy(savedPosition);
        controls.target.copy(savedTarget);
        controls.enabled = true;
        controls.update();
    }

    function lookAhead() {
        rotation.x = 0;
        rotation.z = 0;
        camera.quaternion.setFromEuler(rotation);
    }

    function onKeyDown(event) {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        if (event.code === 'KeyV' && !event.repeat) {
            if (active) {
                exit();
                return;
            }
            const { x, z } = controls.target;
            enter();

            flying = heightAt(x, z) < 0;
            if (!flying) {
                stand(x, z);
                lookAhead();
                body.turnTo(rotation.y);
            }
            return;
        }
        if (!active) return;
        if (event.code === 'KeyE' && !event.repeat) {
            const chest = places.nearestChest(feet);
            if (chest) places.open(chest);
            return;
        }
        if (event.code === 'KeyZ' && !event.repeat) body.toggleMask();
        if (event.code === 'KeyR' && !event.repeat) {
            const isFirst = settings.camera === 'first';
            change('camera', isFirst ? 'third' : 'first');
            return;
        }
        if (event.code === 'KeyX' && !event.repeat) {
            const { x, y, z } = camera.position;
            const deep = heightAt(x, z) < -toWorld(player.deepest);
            if (!flying) {
                flying = true;
            } else if (!deep) {
                // Fall to the ground from where you are
                stand(x, z);
                feet.y = Math.max(feet.y, y - toWorld(player.eyeHeight));
                onGround = false;
            }
            return;
        }
        keys.add(event.code);
        if (event.code === 'Space') event.preventDefault();
    }

    function onKeyUp(event) {
        keys.delete(event.code);
    }

    function onMouseMove(event) {
        if (!active || document.pointerLockElement !== canvas) return;
        const turn = player.mouseSpeed * settings.mouseSpeed;
        const up = settings.invertMouse ? -turn : turn;
        rotation.y -= event.movementX * turn;
        rotation.x = THREE.MathUtils.clamp(
            rotation.x - event.movementY * up,
            -Math.PI / 2 + 0.01,
            Math.PI / 2 - 0.01
        );
        camera.quaternion.setFromEuler(rotation);
    }

    function onDoubleClick(event) {
        if (active) return;
        const rect = canvas.getBoundingClientRect();
        mouse.set(
            (event.clientX - rect.left) / rect.width * 2 - 1,
            -(event.clientY - rect.top) / rect.height * 2 + 1
        );
        camera.updateMatrixWorld();
        raycaster.setFromCamera(mouse, camera);
        const [hit] = raycaster.intersectObject(terrain, false);

        // Ignore the sand under the water
        if (!hit || hit.point.y < 0) return;
        enter();
        stand(hit.point.x, hit.point.z);
        lookAhead();
        body.turnTo(rotation.y);
    }

    function onClick() {
        if (active && document.pointerLockElement !== canvas) {
            lockMouse();
        }
    }

    function onWheel(event) {
        if (!active || settings.camera === 'first') return;
        event.preventDefault();
        distance = THREE.MathUtils.clamp(
            distance * Math.exp(event.deltaY * 0.0012),
            behind.closest,
            behind.furthest
        );
    }

    function clearKeys() {
        keys.clear();
    }

    function readKeys() {
        direction.set(0, 0, 0);
        camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        right.crossVectors(forward, camera.up).normalize();
        if (keys.has('KeyW')) direction.add(forward);
        if (keys.has('KeyS')) direction.sub(forward);
        if (keys.has('KeyD')) direction.add(right);
        if (keys.has('KeyA')) direction.sub(right);
        return keys.has('ShiftLeft') || keys.has('ShiftRight');
    }

    function fly(delta, fast) {
        if (keys.has('Space')) direction.y += 1;
        if (keys.has('KeyC')) direction.y -= 1;
        if (direction.lengthSq() === 0) return;
        direction.normalize();
        camera.position.addScaledVector(
            direction,
            toWorld(fast ? 65 : 5) * delta
        );
    }
    const inside = (x, z) =>
        places.blocked(x, z, feet.y) || rocks.blocked(x, z, feet.y);

    function canStand(x, z) {
        if (inside(x, z)) return inside(feet.x, feet.z);
        const natural = heightAt(x, z);
        const ground = floorAt(x, z);
        if (ground > natural) return true;
        const distance = Math.hypot(x - feet.x, z - feet.z);
        const climb = ground - heightAt(feet.x, feet.z);
        return climb <= distance * player.steepest &&
            (ground > -toWorld(player.deepest) || climb > 0);
    }

    function pace(fast) {
        const depth = Math.max(0, -feet.y) / toWorld(player.deepest);
        const back = keys.has('KeyS') && !keys.has('KeyW') &&
            settings.camera === 'first';
        const step = toWorld(0.5);
        const climb = (heightAt(
            feet.x + direction.x * step,
            feet.z + direction.z * step
        ) - heightAt(feet.x, feet.z)) / step;
        return toWorld(fast && !back ? player.runSpeed : player.walkSpeed)
            * (back ? 0.75 : 1)
            * (1 - Math.min(depth, 1) * 0.65)
            * (1 - THREE.MathUtils.clamp(climb, 0, 1) * 0.5);
    }

    function walk(delta, fast) {
        const depth = Math.max(0, -feet.y) / toWorld(player.deepest);
        const pressed = direction.lengthSq() > 0;
        if (pressed) direction.normalize();
        direction.multiplyScalar(pressed ? pace(fast) : 0);

        const rate = pressed ? player.speedUp : player.slowDown;
        velocity.lerp(
            direction, 1 - Math.exp(-delta * (onGround ? rate : 0.8))
        );
        next.set(feet.x + velocity.x * delta, 0, feet.z + velocity.z * delta);
        const { x, z } = solidTrees.push(next);
        if (canStand(x, z)) {
            feet.x = x;
            feet.z = z;
        } else if (canStand(x, feet.z)) {
            feet.x = x;
        } else if (canStand(feet.x, z)) {
            feet.z = z;
        }
        const ground = floorAt(feet.x, feet.z);
        impact = 0;
        if (onGround && keys.has('Space') && depth < 0.6) {
            fallSpeed = toWorld(player.jumpSpeed);
            onGround = false;
        }
        if (onGround && ground < feet.y - toWorld(0.6)) onGround = false;
        if (onGround) {
            const soft = 1 - Math.exp(-delta * 16);
            feet.y = Math.max(
                THREE.MathUtils.lerp(feet.y, ground, soft),
                ground - toWorld(0.32)
            );
        } else {
            fallSpeed -= toWorld(player.gravity) * delta;
            feet.y += fallSpeed * delta;
            if (feet.y <= ground) {
                feet.y = ground;
                impact = -fallSpeed / toWorld(1);
                fallSpeed = 0;
                onGround = true;
            }
        }
    }


    function follow(delta) {
        body.group.visible = !flying;
        if (flying) return;
        speed.subVectors(feet, lastFeet)
            .divideScalar(Math.max(delta, 0.001) * toWorld(1));
        speed.y = 0;
        lastFeet.copy(feet);
        pullBack = THREE.MathUtils.damp(
            pullBack, settings.camera === 'first' ? 0 : 1, 9, delta
        );
        body.update({
            feet,
            yaw: rotation.y,
            velocity: speed,
            onGround,
            impact,
            firstPerson: pullBack < 0.12
        }, delta);
        eye.lerp(body.eyeOffset(), 1 - Math.exp(-delta * 18));
        camera.position.copy(feet);
        camera.position.y += toWorld(eye.y);
        if (pullBack < 0.002) return;
        camera.getWorldDirection(forward);
        right.set(Math.cos(rotation.y), 0, -Math.sin(rotation.y));
        pivot.copy(feet).addScaledVector(
            right, toWorld(behind.side) * pullBack
        );
        pivot.y += toWorld(THREE.MathUtils.lerp(
            eye.y, behind.height, pullBack
        ));

        let free = distance * pullBack;
        for (let part = 1; part <= 12; part++) {
            const away = distance * pullBack * part / 12;
            spot.copy(pivot).addScaledVector(forward, -toWorld(away));
            const room = spot.y - Math.max(heightAt(spot.x, spot.z), 0);
            if (room < toWorld(behind.aboveGround)) {
                free = distance * pullBack * (part - 1) / 12;
                break;
            }
        }
        camera.position.copy(pivot).addScaledVector(forward, -toWorld(free));
    }

    function update(delta) {
        if (!active) return;
        const time = Math.min(delta, 0.05);
        if (document.pointerLockElement === canvas) {
            const fast = readKeys();
            if (flying) {
                fly(time, fast);
            } else {
                walk(time, fast);
            }
        }
        follow(time);
        hints.update(places, feet);
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('pointerlockchange', clearKeys);
    canvas.addEventListener('dblclick', onDoubleClick);
    canvas.addEventListener('click', onClick);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    function dispose() {
        if (active) exit();
        hints.dispose();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', clearKeys);
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('pointerlockchange', clearKeys);
        canvas.removeEventListener('dblclick', onDoubleClick);
        canvas.removeEventListener('click', onClick);
        canvas.removeEventListener('wheel', onWheel);
    }
    return {
        update,
        startAt,
        exit,
        lockMouse,
        dispose,
        get active() {
            return active;
        }
    };
}