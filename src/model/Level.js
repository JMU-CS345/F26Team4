class Level {
  constructor(width, height, walls = [], worldObjects = []) {
    this.width = width;
    this.height = height;
    this.walls = walls;
    this.worldObjects = worldObjects;
  }

  canOccupyCircle(x, y, radius) {
    const outsideLevel =
      x - radius < 0 ||
      x + radius > this.width ||
      y - radius < 0 ||
      y + radius > this.height;

    if (outsideLevel) {
      return false;
    }

    return ![...this.walls, ...this.worldObjects].some((object) =>
      object.collidable && object.collidesWithCircle(x, y, radius)
    );
  }
}