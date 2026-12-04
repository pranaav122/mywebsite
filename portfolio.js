"use strict";

const themeSwitch = document.querySelector("#theme-switch");
const root = document.documentElement;
const themeSetting = "pranaav-portfolio-theme";
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function readTheme() {
  try {
    const value = localStorage.getItem(themeSetting);
    if (value === "dark" || value === "light") return value;
  } catch {
    // The standalone version can run in a browser that restricts local storage.
  }
  return null;
}

function applyTheme(theme) {
  root.dataset.theme = theme;
  themeSwitch.setAttribute("aria-pressed", String(theme === "dark"));
  document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#202820" : "#eae9df";
}

let chosenTheme = readTheme();

function followSystemTheme() {
  applyTheme(chosenTheme ?? (systemTheme.matches ? "dark" : "light"));
}

function toggleTheme() {
  chosenTheme = root.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(chosenTheme);
  try {
    localStorage.setItem(themeSetting, chosenTheme);
  } catch {
    // The switch still works for the current page.
  }
}

function mountRope() {
  const layer = document.querySelector(".rope-layer");
  const paths = [...layer.querySelectorAll("path")];
  const hit = layer.querySelector(".rope-hit");
  const count = 18;
  const points = Array.from({ length: count + 1 }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  let rest, grip, lastPointer, frame = 0, previous = 0;
  let suppressClick = false;
  let tug = null;

  function clickCord() {
    if (grip || tug) return;
    if (reducedMotion.matches) {
      toggleTheme();
      return;
    }
    const end = points[count];
    tug = { start: performance.now(), x: end.x, y: end.y, switched: false };
    wake();
  }

  function draw() {
    const end = points[count];
    const before = points[count - 1];
    let path = "M 22 0";
    for (let i = 1; i < count; i++) {
      const a = points[i], b = points[i + 1];
      path += ` Q ${22 + a.x} ${a.y} ${22 + (a.x + b.x) / 2} ${(a.y + b.y) / 2}`;
    }
    path += ` L ${22 + end.x} ${end.y}`;
    for (const element of paths) element.setAttribute("d", path);
    themeSwitch.style.setProperty("--rope-x", end.x + "px");
    themeSwitch.style.setProperty("--rope-y", end.y + "px");
    themeSwitch.style.setProperty("--rope-angle", -Math.atan2(end.x - before.x, end.y - before.y) + "rad");
  }

  function reset() {
    rest = innerWidth <= 700 ? 82 : Math.min(248, Math.max(170, innerHeight * .3));
    points.forEach((p, i) => Object.assign(p, {x: 0, y: rest * i / count, vx: 0, vy: 0}));
    draw();
  }

  function step(dt) {
    // Neighbor springs carry sideways motion along the cord. Each node also
    // returns toward its hanging position, with the grabbed node pinned.
    let activity = 0;
    for (let i = 1; i <= count; i++) {
      const p = points[i], t = i / count;
      const ratio = grip ? Math.min(i / grip.index, 1) : 0;
      const targetX = grip ? grip.x * ratio : 0;
      const targetY = rest * t + (grip ? (grip.y - rest * grip.index / count) * ratio : 0);
      if (grip && i === grip.index) {
        Object.assign(p, { x: grip.x, y: grip.y, vx: 0, vy: 0 });
        continue;
      }
      const a = points[i - 1], b = points[i + 1];
      const bendX = b ? a.x + b.x - 2 * p.x : a.x - p.x;
      const bendY = b ? a.y + b.y - 2 * p.y : a.y + rest / count - p.y;
      const stiffness = 47 + (1 - t) * 105;
      p.vx += ((targetX - p.x) * stiffness + bendX * 160 - p.vx * 8) * dt;
      p.vy += ((targetY - p.y) * stiffness + bendY * 160 - p.vy * 9) * dt;
      activity = Math.max(activity, Math.abs(p.vx), Math.abs(p.vy), Math.abs(targetX - p.x), Math.abs(targetY - p.y));
    }
    for (const p of points) { p.x += p.vx * dt; p.y += p.vy * dt; }
    return activity;
  }

  function animate(now) {
    const dt = previous ? Math.min((now - previous) / 1000, .032) : .016;
    previous = now;
    step(dt / 2);
    const activity = step(dt / 2);
    if (tug) {
      const phase = Math.min(1, Math.max(0, (now - tug.start) / 150));
      const eased = Math.sin(phase * Math.PI / 2);
      const end = points[count];
      const travel = innerWidth <= 700 ? 54 : 74;
      end.x = tug.x - 9 * eased;
      end.y = tug.y + travel * eased;
      if (eased >= .8 && !tug.switched) {
        toggleTheme();
        tug.switched = true;
      }
      if (phase === 1) {
        end.vx = 135;
        end.vy = -195;
        tug = null;
      }
    }
    draw();
    frame = 0;
    if (tug || activity > .18) wake();
    else if (!grip) reset();
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function local(event) {
    const box = layer.getBoundingClientRect();
    return { x: event.clientX - box.left - 22, y: event.clientY - box.top };
  }

  function nearest(cursor) {
    let index = 1, distance = Infinity;
    for (let i = 1; i <= count; i++) {
      const d = Math.hypot(points[i].x - cursor.x, points[i].y - cursor.y);
      if (d < distance) { distance = d; index = i; }
    }
    return { index, distance };
  }

  function grab(event) {
    if (grip || tug || event.button !== 0) return;
    const cursor = local(event);
    const index = event.currentTarget === themeSwitch ? count : nearest(cursor).index;
    const p = points[index];
    grip = { id: event.pointerId, index, x: p.x, y: p.y, start: cursor,
      offsetX: p.x - cursor.x, offsetY: p.y - cursor.y, moved: false, switched: false };
    suppressClick = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    themeSwitch.classList.add("is-pulling");
  }

  function move(event) {
    const cursor = local(event);
    if (grip) {
      if (grip.id !== event.pointerId) return;
      const dy = cursor.y - grip.start.y;
      grip.moved ||= Math.hypot(cursor.x - grip.start.x, dy) > 6;
      grip.x = cursor.x + grip.offsetX;
      grip.y = Math.max(4, cursor.y + grip.offsetY);
      if (dy > 45 && !grip.switched) { toggleTheme(); grip.switched = true; }
      if (reducedMotion.matches) {
        points.forEach((p, i) => {
          const ratio = Math.min(i / grip.index, 1);
          p.x = grip.x * ratio;
          p.y = rest * i / count + (grip.y - rest * grip.index / count) * ratio;
        });
        draw();
      } else wake();
    } else if (lastPointer && event.pointerType === "mouse" && !reducedMotion.matches) {
      const near = nearest(cursor);
      if (near.distance < 30) {
        points[near.index].vx += Math.max(-160, Math.min(160, (cursor.x - lastPointer.x) * 12));
        wake();
      }
    }
    lastPointer = cursor;
  }

  function release(event) {
    if (!grip || grip.id !== event.pointerId) return;
    suppressClick = grip.moved || grip.switched || event.type !== "pointerup";
    grip = null;
    themeSwitch.classList.remove("is-pulling");
    if (reducedMotion.matches) reset();
    else wake();
  }

  for (const control of [themeSwitch, hit]) {
    control.addEventListener("pointerdown", grab);
    control.addEventListener("pointerup", release);
    control.addEventListener("pointercancel", release);
    control.addEventListener("lostpointercapture", release);
    control.addEventListener("click", event => {
      if (!suppressClick || event.detail === 0) clickCord();
      suppressClick = false;
    });
  }
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("resize", reset);
  reset();
}

mountRope();
systemTheme.addEventListener("change", followSystemTheme);
followSystemTheme();

const clock = document.querySelector("#local-time");
const chennaiTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
});

function updateClock() {
  const now = new Date();
  clock.dateTime = now.toISOString();
  clock.textContent = chennaiTime.format(now);
}

updateClock();
setInterval(updateClock, 15000);

const screenLabel = document.querySelector("#screen-label");
const terminalDial = document.querySelector("#terminal-dial");
const doorButtons = [...document.querySelectorAll("[data-door]")];
let dialTurns = 0;

terminalDial.addEventListener("click", function advanceDial() {
  dialTurns += 1;
  const field = doorButtons[dialTurns % doorButtons.length];
  screenLabel.textContent = field.querySelector(".door-name").textContent;
  screenLabel.parentElement.dataset.field = field.dataset.door;
  terminalDial.style.setProperty("--turn", `${dialTurns * 120}deg`);
});

const room = document.querySelector("#room");
const roomContent = document.querySelector("#room-content");
let activeDoor = null;

function openDoor(event) {
  if (activeDoor) return;

  const button = event.currentTarget;
  const roomName = button.dataset.door;
  const template = document.getElementById(`room-${roomName}`);
  activeDoor = button;
  button.classList.add("is-opening");

  function enterRoom() {
    room.dataset.room = roomName;
    roomContent.replaceChildren(template.content.cloneNode(true));
    room.showModal();
  }

  if (reducedMotion.matches) {
    enterRoom();
  } else {
    setTimeout(enterRoom, 370);
  }
}

for (const button of doorButtons) {
  button.addEventListener("click", openDoor);
}

room.addEventListener("close", function closeDoor() {
  activeDoor?.classList.remove("is-opening");
  activeDoor?.focus({ preventScroll: true });
  activeDoor = null;
});

let pressedBackdrop = false;
room.addEventListener("pointerdown", function recordPointerStart(event) {
  pressedBackdrop = event.target === room;
});
room.addEventListener("click", function closeFromBackdrop(event) {
  if (pressedBackdrop && event.target === room) {
    room.close();
  }
  pressedBackdrop = false;
});

const milestones = document.querySelectorAll("[data-story]");

function showMilestone(event) {
  for (const button of milestones) {
    const selected = button === event.currentTarget;
    button.setAttribute("aria-pressed", String(selected));
    document.getElementById(button.dataset.story).hidden = !selected;
  }
}

for (const button of milestones) {
  button.addEventListener("click", showMilestone);
}
