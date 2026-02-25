import type { Rect } from '../types/game';

export function detectCollision(rect1: Rect, rect2: Rect): boolean {
  const margin = 8; // slight forgiveness margin
  return (
    rect1.x + margin < rect2.x + rect2.width - margin &&
    rect1.x + rect1.width - margin > rect2.x + margin &&
    rect1.y + margin < rect2.y + rect2.height - margin &&
    rect1.y + rect1.height - margin > rect2.y + margin
  );
}
