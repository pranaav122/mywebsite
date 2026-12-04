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

themeSwitch.addEventListener("click", function toggleTheme() {
  chosenTheme = root.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(chosenTheme);
  try {
    localStorage.setItem(themeSetting, chosenTheme);
  } catch {
    // The switch still works for the current page.
  }
});

let pullStart = null;

themeSwitch.addEventListener("pointerdown", function startPull(event) {
  if (event.button !== 0 || pullStart) return;

  pullStart = { pointerId: event.pointerId, y: event.clientY };
  themeSwitch.setPointerCapture(event.pointerId);
  themeSwitch.classList.add("is-pulling");
  themeSwitch.style.setProperty("--pull-distance", "3px");
});

themeSwitch.addEventListener("pointermove", function stretchCord(event) {
  if (event.pointerId !== pullStart?.pointerId) return;

  const distance = Math.min(44, Math.max(3, event.clientY - pullStart.y));
  themeSwitch.style.setProperty("--pull-distance", `${distance}px`);
});

themeSwitch.addEventListener("lostpointercapture", function releaseCord(event) {
  if (event.pointerId !== pullStart?.pointerId) return;

  pullStart = null;
  themeSwitch.classList.remove("is-pulling");
  themeSwitch.style.removeProperty("--pull-distance");
});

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
