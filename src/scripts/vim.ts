// Vim-style scrolling, modelled on Vimium's scroller.
//   j / k   scroll down / up, keeps going smoothly while held
//   d / u   scroll one page down / up
//   gg      go to the top
//   G       go to the bottom

(() => {
  /** px per tap of j / k */
  const STEP = 60;
  /** how much holding j / k may speed up */
  const MAX_BOOST = 1.6;
  /** ms allowed between the two g's of gg */
  const GG_TIMEOUT = 1000;

  /** `time` goes up on every new keypress, every release of the held key and
   * when the window loses focus. A running animation stops counting the key as
   * held as soon as `time` differs from the value it started with.*/
  let time = 0;
  let downCode = null;
  let pendingG = false;
  let gTimer = null;

  const scroller = () => document.scrollingElement || document.documentElement;

  function isTyping(target) {
    return (
      target instanceof Element &&
      (target.isContentEditable || target.closest("input, textarea, select"))
    );
  }

  /** Scroll by `amount` px (negative = up). With `continuous`, scrolling goes on
   * while the key that started it is held; otherwise it stops after `amount`. */
  function animate(amount, continuous) {
    if (!amount) return;
    const myTime = continuous ? time : ++time;
    const stillDown = () => continuous && time === myTime && downCode !== null;

    const sign = Math.sign(amount);
    amount = Math.abs(amount);
    const duration = Math.max(100, 20 * Math.log(amount)); // longer moves take a bit longer

    let total = 0,
      held = 0,
      boost = 1,
      prev = null;

    function frame(ts) {
      if (prev === null) {
        prev = ts;
        requestAnimationFrame(frame);
        return;
      }
      const elapsed = ts - prev;
      prev = ts;
      held += elapsed;

      // Speed up gently while the key stays down.
      if (stillDown() && held >= 75 && boost < MAX_BOOST) boost *= 1.05;

      let delta = Math.ceil(amount * (elapsed / duration) * boost);
      // Once released: finish the remaining distance of this press, then stop.
      if (!stillDown()) delta = Math.max(0, Math.min(delta, amount - total));
      if (!delta) return;

      const el = scroller();
      const before = el.scrollTop;
      el.scrollBy({ top: sign * delta, behavior: "instant" });
      if (el.scrollTop !== before) {
        // stop at the top / bottom of the page
        total += delta;
        requestAnimationFrame(frame);
      }
    }
    requestAnimationFrame(frame);
  }

  addEventListener("keydown", (e) => {
    if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;

    if (!e.repeat) {
      // any new key stops a held j / k
      time++;
      downCode = e.code;
    }

    const key = e.key;
    if (!["j", "k", "d", "u", "g", "G"].includes(key)) {
      pendingG = false;
      return;
    }
    e.preventDefault();
    if (e.repeat) return; // auto-repeat: the running animation keeps going
    if (key !== "g") pendingG = false;

    const el = scroller();
    switch (key) {
      case "j":
        animate(STEP, true);
        break;
      case "k":
        animate(-STEP, true);
        break;
      case "d":
        animate(innerHeight, false);
        break;
      case "u":
        animate(-innerHeight, false);
        break;
      case "G":
        animate(el.scrollHeight - el.clientHeight - el.scrollTop, false);
        break;
      case "g":
        clearTimeout(gTimer);
        if (pendingG) {
          pendingG = false;
          animate(-el.scrollTop, false);
        } else {
          pendingG = true;
          gTimer = setTimeout(() => {
            pendingG = false;
          }, GG_TIMEOUT);
        }
        break;
    }
  });

  addEventListener("keyup", (e) => {
    if (e.code === downCode) {
      downCode = null;
      time++;
    }
  });

  addEventListener("blur", () => {
    downCode = null;
    time++;
  });
})();
