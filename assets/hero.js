"use strict";
(() => {
  const word = document.querySelector("#hero-word");
  const phrase = document.querySelector(".hero-phrase");
  const stop = document.querySelector("#hero-stop");
  if (!word || !phrase) return;
  const words = ["descubrir.", "imaginar.", "emocionarse.", "compartir.", "descubrir."];
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let timer, started = false, index = 0, count = 0;
  const later = (fn, delay) => { timer = setTimeout(fn, delay); };
  function finish() {
    clearTimeout(timer);
    word.textContent = words[0];
    phrase.classList.remove("is-typing");
    if (stop) { stop.hidden = true; if (document.activeElement === stop) document.querySelector(".hero-title")?.focus(); }
  }
  function type() {
    word.textContent = words[index].slice(0, ++count);
    if (count < words[index].length) later(type, 92);
    else if (index === words.length - 1) later(finish, 2800);
    else later(erase, 2900);
  }
  function erase() {
    word.textContent = words[index].slice(0, --count);
    if (count > 0) later(erase, 46);
    else { index++; later(type, 180); }
  }
  function enter() {
    const page = location.hash.slice(1).split("?")[0];
    if (page && page !== "catalogo") { if (started) finish(); return; }
    if (started) return;
    started = true;
    if (motion.matches || document.hidden) return;
    word.textContent = "";
    phrase.classList.add("is-typing");
    if (stop) stop.hidden = false;
    later(type, 300);
  }
  const motionChange = () => { if (motion.matches) finish(); };
  if (motion.addEventListener) motion.addEventListener("change", motionChange);
  else if (motion.addListener) motion.addListener(motionChange);
  document.addEventListener("visibilitychange", () => { if (document.hidden && started) finish(); });
  stop?.addEventListener("click", finish);
  window.addEventListener("hashchange", enter);
  enter();
})();
