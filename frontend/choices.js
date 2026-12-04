"use strict";
// Keep each select as the preference source and as a native fallback.
window.BasirChoices = (() => {
  const controls = new Map();
  let current = null;
  function close() {
    if (!current) return;
    const { button, list } = current;
    current = null;
    list.hidePopover();
    button.setAttribute("aria-expanded", "false");
    button.removeAttribute("aria-activedescendant");
  }

  function position() {
    if (!current) return;
    const { button, list } = current;
    const rect = button.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0;
    const left = viewport?.offsetLeft || 0;
    const bottom = top + (viewport?.height || document.documentElement.clientHeight);
    const right = left + (viewport?.width || document.documentElement.clientWidth);
    if (rect.bottom < top || rect.top > bottom || !rect.width) return close();
    const width = Math.min(rect.width, right - left - 16);
    const below = bottom - rect.bottom - 12;
    const above = rect.top - top - 12;
    const upwards = below < list.scrollHeight + 2 && above > below;
    list.style.width = width + "px";
    list.style.maxHeight = Math.max(0, upwards ? above : below) + "px";
    list.style.left = Math.max(left + 8, Math.min(rect.left, right - width - 8)) + "px";
    list.style.top = (upwards ? rect.top - list.offsetHeight - 4 : rect.bottom + 4) + "px";
  }

  function highlight(control, index) {
    control.active = index;
    Array.from(control.list.children).forEach((row, i) => {
      row.classList.toggle("highlight", i === index);
    });
    const row = control.list.children[index];
    control.button.setAttribute("aria-activedescendant", row.id);
    if (row.offsetTop < control.list.scrollTop) control.list.scrollTop = row.offsetTop;
    if (row.offsetTop + row.offsetHeight > control.list.scrollTop + control.list.clientHeight)
      control.list.scrollTop = row.offsetTop + row.offsetHeight - control.list.clientHeight;
  }

  function open(control) {
    if (current === control) return;
    close();
    current = control;
    control.button.setAttribute("aria-expanded", "true");
    control.list.showPopover();
    position();
    highlight(control, control.select.selectedIndex);
  }

  function choose(control, index) {
    close();
    if (control.select.selectedIndex !== index) {
      control.select.selectedIndex = index;
      control.select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function enhance(select) {
    const label = select.labels[0];
    const button = document.createElement("button");
    button.id = select.id + "-choice";
    button.className = "choice-trigger";
    button.type = "button";
    button.setAttribute("role", "combobox");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-haspopup", "listbox");
    const value = document.createElement("span");
    value.id = select.id + "-value";
    button.append(value);
    label.id = select.id + "-label";
    label.htmlFor = button.id;
    button.setAttribute("aria-labelledby", label.id);
    const list = document.createElement("div");
    list.className = "choice-list";
    list.popover = "manual";
    list.id = select.id + "-options";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-labelledby", label.id);
    button.setAttribute("aria-controls", list.id);
    const control = { select, button, list, value, active: 0 };
    controls.set(select.id, control);
    Array.from(select.options).forEach((option, i) => {
      const row = document.createElement("div");
      row.setAttribute("role", "option");
      row.id = list.id + "-" + i;
      row.addEventListener("pointerdown", (event) => event.preventDefault());
      row.addEventListener("click", () => choose(control, i));
      list.append(row);
    });
    select.hidden = true;
    select.after(button, list);
    button.addEventListener("click", () => {
      button.focus({ preventScroll: true });
      if (current === control) close();
      else open(control);
    });
    let prefix = "", lastKey = 0;
    button.addEventListener("keydown", (event) => {
      const key = event.key;
      const expanded = current === control;
      if (key === "Escape" && expanded) {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (key === "Tab" && expanded) {
        choose(control, control.active);
      } else if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(key)) {
        event.preventDefault();
        if (expanded && (key === "Enter" || key === " ")) return choose(control, control.active);
        open(control);
        const last = select.options.length - 1;
        if (key === "Home") highlight(control, 0);
        if (key === "End") highlight(control, last);
        if (expanded && key === "ArrowDown") highlight(control, Math.min(last, control.active + 1));
        if (expanded && key === "ArrowUp") highlight(control, Math.max(0, control.active - 1));
      } else if (key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
        const now = performance.now();
        prefix = (now - lastKey < 700 ? prefix : "") + key.toLocaleLowerCase();
        lastKey = now;
        const index = Array.from(select.options).findIndex(option => option.text.toLocaleLowerCase().startsWith(prefix));
        if (index >= 0) {
          open(control);
          highlight(control, index);
        }
      }
    });
  }
  if ("showPopover" in HTMLElement.prototype) {
    document.querySelectorAll("select[data-pref]").forEach(enhance);
    const outside = (event) => {
      if (current && !current.list.contains(event.target) && !current.button.contains(event.target)) close();
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("scroll", (event) => { if (event.target !== current?.list) position(); }, true);
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    window.visualViewport?.addEventListener("scroll", position);
  }
  return {
    close,
    focus(id) { (controls.get(id)?.button || document.getElementById(id)).focus(); },
    sync() {
      for (const {select, button, value, list} of controls.values()) {
        value.textContent = select.selectedOptions[0].text;
        value.lang = select.selectedOptions[0].lang || document.documentElement.lang;
        button.disabled = select.disabled;
        Array.from(select.options).forEach((option, i) => {
          const row = list.children[i];
          row.textContent = option.text;
          row.lang = option.lang || document.documentElement.lang;
          row.setAttribute("aria-selected", String(option.selected));
        });
      }
    },
  };
})();
