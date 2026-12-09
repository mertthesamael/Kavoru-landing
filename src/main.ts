import { initFeaturePicker } from "./feature-picker";

const nav = document.querySelector(".nav") as HTMLElement;
const menuBtn = document.querySelector(".nav__menu") as HTMLButtonElement;

initFeaturePicker();

window.addEventListener("scroll", () => {
  nav.classList.toggle("is-scrolled", window.scrollY > 8);
});

menuBtn?.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  menuBtn.setAttribute("aria-expanded", String(open));
});

document.querySelectorAll('.nav__links a, .nav__actions a[href^="#"]').forEach((link) => {
  link.addEventListener("click", () => {
    nav.classList.remove("is-open");
    menuBtn?.setAttribute("aria-expanded", "false");
  });
});

function initTabs(
  tabSelector: string,
  panelSelector: string,
  tabAttr: string,
  panelAttr: string,
) {
  const tabs = document.querySelectorAll(tabSelector);
  const panels = document.querySelectorAll(panelSelector);

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const id = tab.getAttribute(tabAttr);
      if (!id) return;

      tabs.forEach((t) => {
        t.classList.remove("active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");

      panels.forEach((panel) => {
        panel.classList.toggle("active", panel.getAttribute(panelAttr) === id);
      });
    });
  });
}

initTabs(".code-tab:not(.terminal-tab)", ".code-block", "data-tab", "data-panel");
initTabs(".terminal-tab", ".terminal-block", "data-terminal", "data-terminal-panel");
initTabs(".deploy-tab", ".deploy-panel", "data-deploy-tab", "data-deploy-panel");

async function copyText(text: string, button: HTMLButtonElement, label = "Copy") {
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied!";
    button.classList.add("copied");
    setTimeout(() => {
      button.textContent = label;
      button.classList.remove("copied");
    }, 2000);
  } catch {
    button.textContent = "Failed";
    setTimeout(() => {
      button.textContent = label;
    }, 2000);
  }
}

document.querySelector("[data-copy]")?.addEventListener("click", (e) => {
  const btn = e.currentTarget as HTMLButtonElement;
  const active = document.querySelector(".code-block.active code");
  if (active) void copyText(active.textContent ?? "", btn);
});

document.querySelector("[data-copy-terminal]")?.addEventListener("click", (e) => {
  const btn = e.currentTarget as HTMLButtonElement;
  const code = document.querySelector(".terminal-block.active code");
  if (code) void copyText(code.textContent ?? "", btn);
});

document.querySelector("[data-copy-hero]")?.addEventListener("click", (e) => {
  const btn = e.currentTarget as HTMLButtonElement;
  const text = document.querySelector(".hero__command-text");
  if (text) void copyText(text.textContent ?? "", btn);
});

document.querySelector("[data-copy-deploy]")?.addEventListener("click", (e) => {
  const btn = e.currentTarget as HTMLButtonElement;
  const code = document.querySelector(".deploy-panel.active .deploy-panel__code code");
  if (code) void copyText(code.textContent ?? "", btn, "Copy");
});

function initDeployMesh() {
  const nodes = document.querySelectorAll<HTMLElement>(".deploy-mesh__nodes .deploy-mesh__node");
  if (nodes.length === 0) return;

  let index = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  const highlight = (i: number) => {
    nodes.forEach((node, idx) => {
      node.classList.toggle("is-lit", idx === i);
    });
  };

  const startCycle = () => {
    if (timer) clearInterval(timer);
    highlight(index);
    timer = setInterval(() => {
      index = (index + 1) % nodes.length;
      highlight(index);
    }, 2200);
  };

  nodes.forEach((node, i) => {
    node.addEventListener("mouseenter", () => {
      if (timer) clearInterval(timer);
      index = i;
      highlight(i);
    });
    node.addEventListener("mouseleave", () => {
      startCycle();
    });
  });

  startCycle();
}

initDeployMesh();

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Scroll reveal: elements fade up as they enter; siblings in a grid stagger. */
function initReveal() {
  if (prefersReducedMotion || !("IntersectionObserver" in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
  );

  const targets = document.querySelectorAll<HTMLElement>(
    ".section-head, .code-window, .code-highlight, .feature-card, .scaffold-terminal, .deploy-step, .deploy-showcase__main, .deploy-mesh, .deploy-env-card, .arch-node, .stack-list, .terminal-panel, .cta__card",
  );

  targets.forEach((el) => {
    const siblings = el.parentElement ? Array.from(el.parentElement.children) : [];
    const index = siblings.indexOf(el);
    el.style.setProperty("--delay", `${Math.min(index, 8) * 50}ms`);
    el.classList.add("reveal");
    observer.observe(el);
  });
}

/* Cursor spotlight: feeds pointer position to .spot cards as CSS variables. */
function initSpotlight() {
  if (window.matchMedia("(hover: none)").matches) return;

  document.querySelectorAll<HTMLElement>(".spot").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      card.style.setProperty("--my", `${event.clientY - rect.top}px`);
    });
  });
}

/*
 * Hero console: replays the static transcript in index.html. Command lines
 * (those starting with the "$" prompt) are typed; output lines appear whole.
 * Without JS, or with reduced motion, the full transcript is shown as written.
 */
function initHeroConsole() {
  const code = document.querySelector<HTMLElement>("[data-hero-console] code");
  if (!code || prefersReducedMotion) return;

  const PROMPT = '<span class="c-prompt">$</span> ';
  const lines = code.innerHTML.split("\n");
  const caret = '<span class="c-caret"></span>';
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const escape = (text: string) =>
    text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const decode = (html: string) => {
    const el = document.createElement("textarea");
    el.innerHTML = html;
    return el.value;
  };

  let running = false;

  async function play() {
    if (running) return;
    running = true;
    let done = "";
    code.innerHTML = caret;
    await sleep(500);

    for (const line of lines) {
      if (line.startsWith(PROMPT)) {
        const command = decode(line.slice(PROMPT.length));
        for (let i = 1; i <= command.length; i++) {
          code.innerHTML = `${done}${PROMPT}${escape(command.slice(0, i))}${caret}`;
          await sleep(28 + Math.random() * 40);
        }
        await sleep(380);
      } else {
        await sleep(line.trim() === "" ? 120 : 90);
      }
      done += `${line}\n`;
      code.innerHTML = `${done}${caret}`;
    }
    running = false;
  }

  const visual = document.querySelector(".hero__visual");
  if (visual && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        void play();
      }
    });
    observer.observe(visual);
  } else {
    void play();
  }
}

initReveal();
initSpotlight();
initHeroConsole();
