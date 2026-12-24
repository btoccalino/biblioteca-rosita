"use strict";
(() => {
  const word = document.querySelector("#hero-word");
  const phrase = document.querySelector(".hero-phrase");
  if (!word || !phrase) return;
  const words = ["descubrir.", "imaginar.", "emocionarse.", "compartir."];
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let timer, active = false, index = 0, count = 0;
  const later = (fn, delay) => { timer = setTimeout(fn, delay); };
  function reset() {
    clearTimeout(timer);
    active = false;
    index = 0;
    count = 0;
    word.textContent = words[0];
    phrase.classList.remove("is-typing");
  }
  function type() {
    word.textContent = words[index].slice(0, ++count);
    if (count < words[index].length) later(type, 92);
    else later(erase, 2900);
  }
  function erase() {
    word.textContent = words[index].slice(0, --count);
    if (count > 0) later(erase, 46);
    else { index = (index + 1) % words.length; later(type, 180); }
  }
  function update() {
    const page = location.hash.slice(1).split("?")[0];
    const visible = (!page || page === "catalogo") && !document.hidden && !motion.matches;
    if (!visible) { if (active) reset(); return; }
    if (active) return;
    active = true;
    word.textContent = "";
    phrase.classList.add("is-typing");
    later(type, 300);
  }
  if (motion.addEventListener) motion.addEventListener("change", update);
  else if (motion.addListener) motion.addListener(update);
  document.addEventListener("visibilitychange", update);
  window.addEventListener("hashchange", update);
  update();
})();
