  "use strict";
  if (window.margoMediaViewer) { window.margoMediaViewer.initialize(); return; }
  /* Arrow icons follow Goshtoso Charts' Heroicons controls.
   * MIT License — Copyright (c) Tailwind Labs, Inc.
   * Permission is hereby granted, free of charge, to any person obtaining a copy
   * of this software and associated documentation files (the "Software"), to deal
   * in the Software without restriction, including without limitation the rights
   * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   * copies of the Software, and to permit persons to whom the Software is
   * furnished to do so, subject to the following conditions:
   * The above copyright notice and this permission notice shall be included in all
   * copies or substantial portions of the Software.
   * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   * SOFTWARE.
   */
  const mediaControlIcons = Object.freeze({
    fit: "M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M9 12h6m-3-3v6",
    fullscreen: "M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15",
    collapse: "M9 9V4.5M9 9H4.5M9 9 3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5 5.25 5.25",
    info: "M12 11v6m0-10h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0"
  });
  function setMediaControlIcon(button, icon, label) {
    button.setAttribute("aria-label", label);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", mediaControlIcons[icon]);
    svg.append(path);
    button.replaceChildren(svg);
  }
  const template = document.createElement("template");
  template.innerHTML = viewerHTML;
  const mediaViewers = new WeakMap();
  const print = window.matchMedia("print");
  let resume;
  function beforePrint() {
    const viewer = document.querySelector(".margo-viewer__dialog[open]")?.parentElement;
    if (viewer && !resume) resume = mediaViewers.get(viewer.closest("figure")).suspend();
  }
  function afterPrint() {
    if (print.matches) return;
    resume?.();
    resume = null;
  }
  window.addEventListener("beforeprint", beforePrint);
  window.addEventListener("afterprint", afterPrint);
  print.addEventListener("change", () => print.matches ? beforePrint() : afterPrint());

  function bindHelp(node, canvas, viewControls, className, noun) {
    const helpRoot = node.querySelector("template[data-margo-mermaid-help]")?.content.firstElementChild?.cloneNode(true);
    const helpButton = helpRoot?.querySelector("button");
    const helpPanel = helpRoot?.querySelector('[role="tooltip"]');
    const helpTrigger = helpRoot?.querySelector("[data-tooltip-content-id]");
    let helpOpen = false;
    let helpInitialized = false;
    let helpListeners;
    if (!helpRoot) return () => {};
    // Adapt the rendered Goshtoso Help to the shared standalone runtime.
    // Template content stays inert until prepared, avoiding a second Alpine
    // controller when a configured site also owns Goshtoso interactions.
    for (const element of [helpRoot, ...helpRoot.querySelectorAll("*")]) {
      for (const attribute of [...element.attributes]) {
        if (attribute.name.startsWith("x-")) element.removeAttribute(attribute.name);
      }
    }
    helpRoot.classList.add("margo-viewer__help");
    helpRoot.dataset.tooltipPosition = "bottom";
    helpButton.className = className("icon-button");
    setMediaControlIcon(helpButton, "info", noun + " help");
    helpButton.setAttribute("aria-expanded", "false");
    helpButton.setAttribute("aria-controls", helpPanel.id);
    helpButton.setAttribute("aria-describedby", helpPanel.id);
    helpPanel.hidden = true;
    helpButton.addEventListener("click", () => setHelpOpen(!helpOpen));
    viewControls.append(helpRoot);
    return () => { if (helpOpen) setHelpOpen(false); };

    function setHelpOpen(open) {
      if (!helpInitialized) {
        window.goshtosoInitTooltipTrigger(helpTrigger, false);
        window.goshtosoInitTooltipPortal(helpRoot);
        helpInitialized = true;
      }
      helpOpen = open;
      helpListeners?.abort();
      window.goshtosoSetTooltipExpanded(helpTrigger, open);
      helpPanel.hidden = !open;
      helpPanel.style.opacity = open ? "1" : "";
      window.goshtosoSetTooltipPortal(helpRoot, open);
      if (!open) return;
      helpListeners = new AbortController();
      const options = {capture: true, signal: helpListeners.signal};
      document.addEventListener("gs-media-detached", event => {
        if (event.detail === canvas.id) setHelpOpen(false);
      }, options);
      document.addEventListener("pointerdown", (event) => {
        if (!helpRoot.contains(event.target)) setHelpOpen(false);
      }, options);
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        setHelpOpen(false);
        helpButton.focus({preventScroll: true});
      }, options);
      window.addEventListener("beforeprint", () => setHelpOpen(false), {signal: helpListeners.signal});
      window.matchMedia("print").addEventListener("change", (event) => {
        if (event.matches) setHelpOpen(false);
      }, {signal: helpListeners.signal});
    }
  }

  function attachViewer(node, media, position) {
    if (!node.isConnected || node.closest(".margo-deck")) return;
    const previous = mediaViewers.get(node);
    if (previous) return previous.replace(media, position);

    const isImage = media.localName === "img";
    const noun = isImage ? "Image" : "Diagram";
    const className = (part) => "margo-viewer__" + part + (isImage ? "" : " margo-mermaid__" + part);
    const original = node.querySelector(isImage ? ".margo-image__canvas" : ".margo-mermaid__canvas");
    const caption = node.querySelector("figcaption");
    const viewer = template.content.firstElementChild.cloneNode(true);
    const stage = viewer.querySelector("[data-viewer-stage]");
    const canvas = viewer.querySelector("gs-media-viewport");
    const dialog = viewer.querySelector("dialog");
    const header = viewer.querySelector("[data-viewer-top]");
    const controls = viewer.querySelector("[data-viewer-toolbar]");
    const [zoomControls, viewControls] = viewer.querySelectorAll("gs-media-controls");
    const action = name => viewer.querySelector('[data-viewer-action="' + name + '"]');
    const expand = action("expand");
    const fullscreen = action("fullscreen");
    const close = action("close");
    viewer.id = caption.id + "-viewer";
    viewer.setAttribute("aria-labelledby", caption.id);
    stage.className = className("viewer");
    dialog.className = className("dialog");
    dialog.setAttribute("closedby", "any");
    canvas.id = viewer.id + "-viewport";
    for (const {name, value} of original.attributes) canvas.setAttribute(name, value);
    canvas.classList.add("margo-viewer__viewport");
    const source = node.querySelector(".margo-mermaid__accessible-source");
    if (source) stage.append(source);
    function setAspect(content) {
      const {width, height} = isImage ? {width: content.naturalWidth, height: content.naturalHeight} : content.viewBox.baseVal;
      canvas.style.aspectRatio = width + " / " + height;
      canvas.style.setProperty("--margo-media-height", height + "px");
    }
    setAspect(media);
    canvas.append(media);

    // Keep the compact document toolbar and the existing accessible names.
    const title = document.createElement("h2");
    title.id = viewer.id + "-title";
    title.className = className("dialog-title");
    title.textContent = caption.textContent;
    dialog.setAttribute("aria-labelledby", title.id);
    header.className = className("header");
    controls.className = className("controls");
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", noun + " controls");
    controls.setAttribute("aria-describedby", caption.id);
    for (const group of [zoomControls, viewControls]) group.setAttribute("for", canvas.id);
    zoomControls.className = className("zoom-controls");
    zoomControls.setAttribute("aria-label", noun + " zoom controls");
    viewControls.className = className("view-controls");
    viewControls.setAttribute("aria-label", noun + " view controls");
    const status = zoomControls.querySelector("output");
    status.setAttribute("aria-label", noun + " zoom");
    status.setAttribute("aria-live", "polite");
    const fit = viewControls.querySelector("[data-media-action=fit]");
    const actual = viewControls.querySelector("[data-media-action=actual]");
    setMediaControlIcon(fit, "fit", "Fit " + noun.toLowerCase());
    zoomControls.replaceChildren(...zoomControls.firstElementChild.children);
    viewControls.replaceChildren(fit, expand, fullscreen);
    if (isImage) viewControls.prepend(actual);
    expand.setAttribute("aria-haspopup", "dialog");
    expand.setAttribute("aria-expanded", "false");
    fullscreen.removeAttribute("data-viewer-action");
    fullscreen.setAttribute("aria-pressed", "false");
    action("tools").hidden = true;
    controls.append(viewControls);
    header.replaceChildren(title, controls);
    stage.prepend(close, header);
    for (const button of stage.querySelectorAll("button")) {
      button.className = className("icon-button");
      button.removeAttribute("title");
      if (button.hasAttribute("data-media-action")) button.setAttribute("aria-controls", canvas.id);
    }
    close.classList.add("margo-viewer__close");

    const dismissHelp = bindHelp(node, canvas, viewControls, className, noun);
    let fullscreenOnly = false;
    let overflow;
    let opener = expand;
    let inlinePosition;
    function rememberInline(trigger) {
      opener = trigger;
      inlinePosition = {left: canvas.scrollLeft, top: canvas.scrollTop};
    }
    expand.addEventListener("click", () => rememberInline(expand));
    let listeners;
    function updateHeaderAccess() {
      // Tooltip pseudo-elements can extend beyond the header without clipping content.
      const scrollable = dialog.open && title.offsetHeight + controls.offsetHeight > header.clientHeight + 1;
      header.classList.toggle("margo-viewer__header--scrollable", scrollable);
      if (scrollable) {
        header.tabIndex = 0;
        header.setAttribute("role", "region");
        header.setAttribute("aria-label", noun + " caption and controls");
      } else {
        header.removeAttribute("tabindex");
        header.removeAttribute("role");
        header.removeAttribute("aria-label");
      }
    }

    function updateHeader() {
      if (!viewer.expanded || print.matches) return;
      const vv = window.visualViewport;
      if (vv) {
        dialog.style.setProperty("--margo-viewer-visible-width", vv.width + "px");
        dialog.style.setProperty("--margo-viewer-visible-height", vv.height + "px");
      }
      updateHeaderAccess();
      canvas.resize();
    }

    function updateFullscreen(fallback = false) {
      dialog.classList.toggle("margo-viewer__dialog--fullscreen", fallback);
      if (!isImage) dialog.classList.toggle("margo-mermaid__dialog--fullscreen", fallback);
      const active = fallback || document.fullscreenElement === stage;
      fullscreen.setAttribute("aria-pressed", String(active));
      setMediaControlIcon(fullscreen, active ? "collapse" : "fullscreen", active ? "Exit fullscreen" : "Fullscreen");
      updateHeader();
    }

    // Fullscreen is also available directly from a figure. A rejected native
    // request still leaves the reader in a full-size Goshtoso dialog.
    fullscreen.addEventListener("click", async () => {
      if (document.fullscreenElement === stage) return viewer.dismiss("fullscreen");
      if (dialog.classList.contains("margo-viewer__dialog--fullscreen")) {
        if (fullscreenOnly) viewer.dismiss();
        else updateFullscreen();
        return;
      }
      fullscreenOnly = !viewer.expanded;
      if (fullscreenOnly) {
        rememberInline(fullscreen);
        viewer.open(fullscreen);
      }
      const signal = listeners.signal;
      try {
        await stage.requestFullscreen();
      } catch {
        if (!signal.aborted) updateFullscreen(true);
      }
    });
    stage.addEventListener("fullscreenchange", () => {
      if (!viewer.expanded) return;
      if (fullscreenOnly && document.fullscreenElement !== stage) viewer.dismiss();
      else updateFullscreen();
    });
    canvas.addEventListener("dblclick", event => {
      if (event.sourceCapabilities?.firesTouchEvents || event.target.closest("a,button")) return;
      if (!viewer.expanded) {
        rememberInline(canvas);
        viewer.open(canvas);
      }
    });
    viewer.addEventListener("gs-media-open", () => {
      dismissHelp();
      expand.setAttribute("aria-expanded", "true");
      canvas.setAttribute("aria-labelledby", title.id);
      controls.setAttribute("aria-describedby", title.id);
      overflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = "hidden";
      listeners = new AbortController();
      window.visualViewport?.addEventListener("resize", updateHeader, {signal: listeners.signal});
      updateHeader();
    });
    viewer.addEventListener("gs-media-dismiss", () => {
      listeners?.abort();
      dismissHelp();
      expand.setAttribute("aria-expanded", "false");
      canvas.setAttribute("aria-labelledby", caption.id);
      controls.setAttribute("aria-describedby", caption.id);
      updateHeaderAccess();
      document.documentElement.style.overflow = overflow;
      fullscreenOnly = false;
      updateFullscreen();
    });

    mediaViewers.set(node, {
      position: () => ({left: canvas.scrollLeft, top: canvas.scrollTop}),
      async replace(next, position) {
        if (canvas.firstElementChild === next) return;
        if (await canvas.replaceSource(next, {preserveView: true})) {
          setAspect(next);
          if (position) canvas.scrollTo(position.left, position.top);
        }
      },
      suspend() {
        const {mode, scale, scrollLeft, scrollTop} = canvas;
        // Print CSS removes scrollable overflow. Restore it before Goshtoso
        // snapshots the inline view again on return to screen media.
        const trigger = opener;
        viewer.dismiss("removed");
        return () => {
          if (!viewer.isConnected) return;
          canvas.resize();
          if (inlinePosition) canvas.scrollTo(inlinePosition.left, inlinePosition.top);
          if (!viewer.open(trigger)) return;
          if (mode === "actual") canvas.actualSize();
          else if (mode === "width") canvas.fitWidth();
          else if (mode === "height") canvas.fitHeight();
          else if (mode === "zoom") canvas.zoom(scale);
          canvas.scrollTo(scrollLeft, scrollTop);
        };
      }
    });
    original.replaceWith(viewer);
  }

  function initialize() {
    document.querySelectorAll("[data-margo-image-viewer]").forEach((node) => {
      const image = node.querySelector("img");
      if (!image) return;
      const attach = () => {
        if (image.naturalWidth > 0 && image.naturalHeight > 0) attachViewer(node, image);
      };
      if (image.complete) attach();
      else if (!image.dataset.margoViewerPending) {
        image.dataset.margoViewerPending = "true";
        image.addEventListener("load", attach, {once: true});
      }
    });
  }
  window.margoMediaViewer = Object.freeze({
    attach: attachViewer,
    position: (node) => mediaViewers.get(node)?.position(),
    initialize
  });
  document.addEventListener("htmx:after:settle", initialize);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, {once: true});
  else initialize();
