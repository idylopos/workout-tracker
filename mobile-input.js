// iOS can resize and pan the visual viewport without resizing the layout viewport.
// Anchor the controls to the visible bottom, without treating pinch zoom as a keyboard.
export function viewportBottomInset(layoutHeight, viewport) {
  if (!viewport || Math.abs(viewport.scale - 1) > 0.05) return 0;
  return Math.max(0, layoutHeight - viewport.height - viewport.offsetTop);
}

export function setEntryAction(field, fields, completed) {
  const index = fields.indexOf(field);
  const next = index >= 0 ? fields[index + 1] : null;
  if (next) return { label: "Next", next };
  return { label: completed ? "Done" : "Complete set", next: null };
}

export function mountMobileInputUi() {
  const toolbar = document.querySelector("#input-toolbar");
  const context = document.querySelector("#input-context");
  const nextButton = document.querySelector("#input-next");
  const doneButton = document.querySelector("#input-done");
  const mobile = window.matchMedia("(max-width: 680px)");
  let field = null;
  let frame = null;

  const editable = (element) => element?.matches(
    'textarea, input:not([type]), input[type="text"], input[type="number"], input[type="search"], input[type="email"], input[type="password"], input[type="tel"], input[type="url"]',
  ) && !element.readOnly && !element.disabled;
  const visible = (element) => element.getClientRects().length > 0;
  const rowFields = (row) => [...row.querySelectorAll('input[type="number"], .effort-trigger')]
    .filter((element) => !element.disabled && visible(element));

  function actionForField() {
    const row = field?.closest(".set-row");
    return row ? setEntryAction(field, rowFields(row), row.querySelector(".set-done input").checked)
      : { label: "Done", next: null };
  }

  function update() {
    frame = null;
    if (!field?.isConnected || !visible(field)) field = null;
    const editing = mobile.matches && Boolean(field);
    const inset = viewportBottomInset(document.documentElement.clientHeight, window.visualViewport);
    document.documentElement.style.setProperty("--viewport-bottom", `${inset}px`);
    document.body.classList.toggle("is-editing", editing);
    // Modal dialogs own their input actions and render above the page's toolbar.
    toolbar.hidden = !editing || Boolean(field?.closest("dialog"));
    if (toolbar.hidden) return;
    const row = field.closest(".set-row");
    const fieldLabel = field.closest(".set-field")?.querySelector("span")?.textContent;
    context.textContent = row ? `Set ${Number(row.dataset.setIndex) + 1} · ${fieldLabel}` : "Editing";
    const action = actionForField();
    nextButton.textContent = action.label;
    nextButton.hidden = !row || action.label === "Done";
    field.enterKeyHint = action.next ? "next" : "done";
  }

  function scheduleUpdate() {
    if (frame === null) frame = window.requestAnimationFrame(update);
  }

  function keepFieldVisible() {
    if (!mobile.matches || !field || toolbar.hidden) return;
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0;
    const bottom = top + (viewport?.height || window.innerHeight) - toolbar.offsetHeight - 12;
    const rect = field.getBoundingClientRect();
    if (rect.bottom > bottom) window.scrollBy({ top: rect.bottom - bottom, behavior: "instant" });
    else if (rect.top < top + 12) window.scrollBy({ top: rect.top - top - 12, behavior: "instant" });
  }

  function finish() {
    const previous = field;
    field = null;
    previous?.blur();
    // Keep keyboard users in the current set instead of leaving focus on a hidden toolbar.
    const done = previous?.closest(".set-row")?.querySelector(".set-done input");
    done?.focus({ preventScroll: true });
    update();
  }

  function advance() {
    if (!field?.isConnected) return finish();
    const action = actionForField();
    if (action.next) {
      action.next.focus();
      if (action.next.matches(".effort-trigger")) action.next.click();
      return;
    }
    if (action.label === "Complete set") {
      const row = field.closest(".set-row");
      const invalid = rowFields(row).find((input) => input.validity && (
        input.validity.badInput || input.validity.rangeUnderflow || input.validity.rangeOverflow
      ));
      if (invalid) {
        invalid.focus();
        invalid.reportValidity();
        return;
      }
      // Reuse the checkbox's normal completion path: accepted targets, draft, progress, rest.
      row.querySelector(".set-done input").click();
    }
    finish();
  }

  document.addEventListener("focusin", (event) => {
    if (toolbar.contains(event.target)) return;
    field = editable(event.target) ? event.target : null;
    update();
    if (field) window.requestAnimationFrame(keepFieldVisible);
  });
  document.addEventListener("focusout", () => {
    window.requestAnimationFrame(() => {
      if (!editable(document.activeElement) && !toolbar.contains(document.activeElement)) field = null;
      update();
    });
  });
  // Keep focus on the number field during taps so Next does not dismiss/reopen the keyboard.
  toolbar.addEventListener("pointerdown", (event) => event.preventDefault());
  doneButton.addEventListener("click", finish);
  nextButton.addEventListener("click", advance);
  document.addEventListener("keydown", (event) => {
    if (!mobile.matches || toolbar.hidden || event.target !== field) return;
    if (event.key === "Escape") {
      event.preventDefault();
      finish();
    } else if (event.key === "Enter" && field.matches('.set-row input[type="number"]')) {
      event.preventDefault();
      advance();
    }
  });
  window.visualViewport?.addEventListener("resize", () => {
    update();
    keepFieldVisible();
  });
  window.visualViewport?.addEventListener("scroll", scheduleUpdate);
  window.addEventListener("resize", scheduleUpdate);
  mobile.addEventListener("change", scheduleUpdate);
  update();
}
