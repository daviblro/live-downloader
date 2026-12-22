import "@testing-library/jest-dom/vitest";

// jsdom has no modal dialogs yet. This covers opening and closing only; the
// browser provides the focus trap and the Esc key.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.removeAttribute("open");
};
