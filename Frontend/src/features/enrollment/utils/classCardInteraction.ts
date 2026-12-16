export interface KeyboardEventLike {
  key: string;
  target: unknown;
  currentTarget: unknown;
  preventDefault: () => void;
}

export interface ClickEventLike {
  stopPropagation: () => void;
}

export function handleClassCardKeyDown<T>(
  event: KeyboardEventLike,
  item: T,
  onSelect?: (item: T) => void,
): void {
  if (!onSelect) return;
  if (event.target !== event.currentTarget) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onSelect(item);
  }
}

export function handleClassCardActionClick(
  event: ClickEventLike,
  action: () => void,
): void {
  event.stopPropagation();
  action();
}

