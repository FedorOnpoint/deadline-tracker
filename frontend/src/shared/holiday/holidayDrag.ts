type DragActions = {
  enabled: (element: HTMLElement) => boolean;
  start: (element: HTMLElement) => void;
  move: (element: HTMLElement, left: number, top: number, dx: number, dy: number) => void;
  finish: (element: HTMLElement) => void;
};

export function enableHolidayDragging(scene: HTMLElement, actions: DragActions) {
  let drag:
    | {
        element: HTMLElement;
        pointerId: number;
        startX: number;
        startY: number;
        lastX: number;
        lastY: number;
        offsetX: number;
        offsetY: number;
        width: number;
        moved: boolean;
      }
    | undefined;
  let suppressClickUntil = 0;

  function down(event: PointerEvent) {
    if (drag || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element))
      return;
    const element = event.target.closest<HTMLElement>('.holiday-sticker');
    if (!element || !scene.contains(element) || !actions.enabled(element)) return;
    const rect = element.getBoundingClientRect();
    drag = {
      element,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      width: rect.width,
      moved: false,
    };
    element.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) return;
      drag.moved = true;
      drag.element.style.width = `${drag.width}px`;
      drag.element.dataset.dragging = 'true';
      actions.start(drag.element);
    }
    event.preventDefault();
    actions.move(
      drag.element,
      event.clientX - drag.offsetX,
      event.clientY - drag.offsetY,
      event.clientX - drag.lastX,
      event.clientY - drag.lastY,
    );
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
  }

  function cancel() {
    if (!drag) return;
    const { element, pointerId, moved } = drag;
    drag = undefined;
    delete element.dataset.dragging;
    if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
    if (moved) {
      suppressClickUntil = performance.now() + 400;
      actions.finish(element);
    }
  }

  function up(event: PointerEvent) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.moved) {
      event.preventDefault();
      event.stopPropagation();
    }
    cancel();
  }

  function suppressClick(event: MouseEvent) {
    if (event.detail === 0 || performance.now() >= suppressClickUntil) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  scene.addEventListener('pointerdown', down);
  scene.addEventListener('pointermove', move);
  scene.addEventListener('pointerup', up, true);
  scene.addEventListener('pointercancel', up, true);
  scene.addEventListener('lostpointercapture', cancel);
  scene.addEventListener('click', suppressClick, true);
  scene.addEventListener('dblclick', suppressClick, true);
  window.addEventListener('blur', cancel);

  return {
    active: () => Boolean(drag),
    cancel,
    dispose() {
      cancel();
      scene.removeEventListener('pointerdown', down);
      scene.removeEventListener('pointermove', move);
      scene.removeEventListener('pointerup', up, true);
      scene.removeEventListener('pointercancel', up, true);
      scene.removeEventListener('lostpointercapture', cancel);
      scene.removeEventListener('click', suppressClick, true);
      scene.removeEventListener('dblclick', suppressClick, true);
      window.removeEventListener('blur', cancel);
    },
  };
}
