import { Modal, type ModalProps } from "react-native";

/**
 * RN Modal with Android back (onRequestClose) and iOS sheet swipe dismiss (onDismiss)
 * wired to the same close handler.
 */
export function AppModal({
  onClose,
  onRequestClose,
  onDismiss,
  ...props
}: ModalProps & { onClose: () => void }) {
  return <Modal onRequestClose={onRequestClose ?? onClose} onDismiss={onDismiss ?? onClose} {...props} />;
}