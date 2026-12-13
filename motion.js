(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const button = document.querySelector("#motion-toggle");
  const hero = document.querySelector(".hero-portrait-wrap");
  if (!button || !hero || !Element.prototype.animate) return;
  const key = "gv-motion-paused";
  let paused = false;
  try { paused = localStorage.getItem(key) === "true"; } catch {}
  const active = () => !reduce.matches && !paused;
  const curve = "cubic-bezier(.18,.76,.26,1)";
  const effects = new Map();
  const reset = () => {
    for (const name of ["--mx", "--my", "--gx", "--gy"]) hero.style.removeProperty(name);
  };
  const label = () => {
    const vi = root.lang === "vi";
    button.querySelector(".motion-label").textContent = vi ? "Hiệu ứng" : "Motion";
    button.setAttribute("aria-pressed", String(active()));
  };
  function sync() {
    root.classList.toggle("motion-enabled", active());
    button.hidden = reduce.matches;
    if (!active()) {
      effects.forEach(effect => effect.cancel());
      effects.clear();
      reset();
    }
    label();
  }
  function enter(element, options = {}) {
    if (!active() || !element) return;
    const { x = 0, y = 18, alpha = .3, delay = 0, duration = 520 } = options;
    effects.get(element)?.cancel();
    const effect = element.animate([
      {opacity:alpha,translate:`${x}px ${y}px`},
      {opacity:1,translate:"0px 0px"}
    ], {duration,delay,easing:curve,fill:"backwards"});
    effects.set(element, effect);
    const clean = () => { if (effects.get(element) === effect) effects.delete(element); };
    effect.addEventListener("finish",clean,{once:true});
    effect.addEventListener("cancel",clean,{once:true});
  }
  button.addEventListener("click", () => {
    paused = !paused;
    try { localStorage.setItem(key, String(paused)); } catch {}
    sync();
  });
  reduce.addEventListener("change",sync);
  new MutationObserver(label).observe(root,{attributes:true,attributeFilter:["lang"]});
  sync();
  const intro = [...document.querySelectorAll(".hero-eyebrow,.hero-title .title-line,.hero-role,.hero-description,.hero-actions")];
  intro.forEach((el,i)=>enter(el,{delay:i*63,y:23,alpha:.04,duration:610}));
  enter(hero,{alpha:.15,x:24,y:0,delay:120,duration:850});
  if ("IntersectionObserver" in window) {
    const ambient = new IntersectionObserver(([entry]) => root.classList.toggle("motion-idle", !entry.isIntersecting));
    ambient.observe(hero);
    const reveal = new IntersectionObserver((entries, ob) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        ob.unobserve(entry.target);
        if (!entry.target.contains(document.activeElement)) enter(entry.target,{alpha:.29,y:30,duration:620});
      });
    },{threshold:.13});
    document.querySelectorAll(".projects-heading,.project-toolbar,.repo-carousel-shell,.journey-media,.timeline-item,.research-intro,.research-card,.media-column,.content-column,.expertise-card,.contact-links").forEach(el => reveal.observe(el));
  }
  let pending = 0;
  let point = null;
  hero.addEventListener("pointermove", event => {
    if (!active() || !fine.matches || event.pointerType === "touch") return;
    point = [event.clientX,event.clientY];
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      if (!point || !active()) return;
      const rect = hero.getBoundingClientRect();
      const x = Math.max(0,Math.min(1,(point[0]-rect.left)/rect.width));
      const y = Math.max(0,Math.min(1,(point[1]-rect.top)/rect.height));
      hero.style.setProperty("--mx",`${(x-.5)*24}px`);
      hero.style.setProperty("--my",`${(y-.5)*20}px`);
      hero.style.setProperty("--gx",`${x*100}%`);
      hero.style.setProperty("--gy",`${y*100}%`);
    });
  },{passive:true});
  hero.addEventListener("pointerleave",()=>{point=null;reset();});
  function animateRole() {
    const selectors = [".hero-eyebrow",".hero-title .title-line",".hero-role",".hero-description",".hero-actions"];
    [...document.querySelectorAll(selectors.join(","))].forEach((el,i)=>enter(el,{x:-14,y:8,alpha:.12,delay:i*32,duration:440}));
    enter(document.querySelector(".hero-portrait figcaption"),{y:11,alpha:.2,duration:420});
  }
  function animateCards(direction) {
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      document.querySelectorAll(".repo-card:not([hidden]):not([inert])").forEach((el,i)=>
        enter(el,{x:direction*13,y:direction?4:13,alpha:.58,delay:i*42,duration:410}));
    }));
  }
  document.addEventListener("click", event => {
    const control = event.target.closest(".role-switcher-options button,#language-toggle,.project-filters button,#repoPrev,#repoNext");
    if (!control || !active() || control.disabled) return;
    if (control.matches(".role-switcher-options button,#language-toggle")) { animateRole(); animateCards(0); }
    else animateCards(control.id==="repoPrev"?-1:control.id==="repoNext"?1:0);
  });
  window.addEventListener("popstate",()=>{animateRole();animateCards(0);});
})();
