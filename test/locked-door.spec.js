describe("LockedDoor", function () {
    function createShopDoor(entranceSide) {
        const room = DungeonRooms.createRoom(DungeonRooms.layouts.ShopRoom, [entranceSide]);
        const doorway = room.tunnels.find((tunnel) => tunnel.side === entranceSide);
        return {
            doorway,
            door: new LockedDoor(
                entranceSide,
                doorway.x,
                doorway.y,
                doorway.width,
                doorway.height
            )
        };
    }

    it("fills the shop doorway it belongs to", function () {
        for (const entranceSide of ["north", "south", "east", "west"]) {
            const { doorway, door } = createShopDoor(entranceSide);
            expect(door.xpos).withContext(entranceSide).toBe(doorway.x);
            expect(door.ypos).withContext(entranceSide).toBe(doorway.y);
            expect(door.width).withContext(entranceSide).toBe(doorway.width);
            expect(door.height).withContext(entranceSide).toBe(doorway.height);
            expect(door.collidable).withContext(entranceSide).toBe(true);
            expect(door.interactable).withContext(entranceSide).toBe(true);
        }
    });

    it("uses the sideways sprite for east and west doorways", function () {
        for (const entranceSide of ["east", "west"]) {
            const { door } = createShopDoor(entranceSide);
            expect(door.spriteX).withContext(entranceSide).toBe(96);
            expect(door.spriteY).withContext(entranceSide).toBe(64);
            expect(door.sourceWidth).withContext(entranceSide).toBe(16);
            expect(door.sourceHeight).withContext(entranceSide).toBe(32);
        }
    });

    it("uses the face sprite for north and south doorways", function () {
        for (const entranceSide of ["north", "south"]) {
            const { door } = createShopDoor(entranceSide);
            expect(door.spriteX).withContext(entranceSide).toBe(96);
            expect(door.spriteY).withContext(entranceSide).toBe(96);
            expect(door.sourceWidth).withContext(entranceSide).toBe(32);
            expect(door.sourceHeight).withContext(entranceSide).toBe(16);
        }
    });

    it("stays shut when the player has no key", function () {
        const { door } = createShopDoor("north");
        const player = new Player(MageClass.FIREMAGE);

        expect(door.onInteract(player)).toBe(false);
        expect(door.opened).toBe(false);
        expect(door.collidable).toBe(true);
        expect(door.interactable).toBe(true);
    });

    it("opens and removes itself once unlocked with a key", function () {
        const { door } = createShopDoor("north");
        const player = new Player(MageClass.FIREMAGE);
        player.keys = 1;

        expect(door.onInteract(player)).toBe(true);
        expect(player.keys).toBe(0);
        expect(door.opened).toBe(true);
        expect(door.collidable).toBe(false);
        expect(door.interactable).toBe(false);
        expect(door.onInteract(player)).toBe(false);
    });
});
