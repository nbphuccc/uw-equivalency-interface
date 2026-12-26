import { useLayoutEffect, useRef, type RefObject } from "react";
import { animateModal } from "../utils/animateModal";

export function useModalTransition(
  dialogRef: RefObject<HTMLElement | null>,
  targetRef: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  const animations = useRef<Animation[]>([]);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (dialog instanceof HTMLDialogElement) dialog.showModal();
    animations.current = animateModal(dialog, targetRef.current, true);
    return () => {
      animations.current.forEach(animation => animation.cancel());
      if (dialog instanceof HTMLDialogElement) dialog.close();
    };
  }, [dialogRef, targetRef]);

  return async function closeModal(beforeClose?: () => void) {
    const dialog = dialogRef.current;
    if (!dialog || dialog.inert) return;
    dialog.inert = true;

    const nativeDialog = dialog instanceof HTMLDialogElement;
    if (animations.current[0]?.playState === "running") {
      animations.current.forEach(animation => {
        animation.effect?.updateTiming({ fill: "both" });
        animation.reverse();
      });
    } else {
      animations.current = animateModal(dialog, targetRef.current, false);
    }
    await Promise.allSettled(animations.current.map(animation => animation.finished));
    if (!dialog.isConnected) return;

    beforeClose?.();
    if (nativeDialog) dialog.close();
    onClose();
  };
}
