describe("Shop", function () {
    function createShop(entranceSide) {
        const room = DungeonRooms.createRoom(DungeonRooms.layouts.ShopRoom, [entranceSide]);
        return new Shop(room, { x: 0, y: 0 });
    }

    it("stands on the wall opposite the entrance and faces the room", function () {
        const expectations = {
            north: { wallSide: "south", facing: "up", keeperRow: 2 },
            south: { wallSide: "north", facing: "down", keeperRow: 0 },
            west: { wallSide: "east", facing: "left", keeperRow: 1 },
            east: { wallSide: "west", facing: "right", keeperRow: 1 }
        };

        for (const [entranceSide, expected] of Object.entries(expectations)) {
            const shop = createShop(entranceSide);
            expect(shop.wallSide).withContext(entranceSide).toBe(expected.wallSide);
            expect(shop.facing).withContext(entranceSide).toBe(expected.facing);
            expect(shop.keeperRow).withContext(entranceSide).toBe(expected.keeperRow);
        }
    });

    it("picks the front, side, and back views from the shop sheet", function () {
        const front = createShop("south");
        expect(front.spriteX).toBe(0);
        expect(front.spriteY).toBe(0);

        const side = createShop("east");
        expect(side.spriteX).toBe(0);
        expect(side.spriteY).toBe(16);

        const back = createShop("north");
        expect(back.spriteX).toBe(0);
        expect(back.spriteY).toBe(48);
    });

    it("only flips the counter and keeper when they face left", function () {
        for (const entranceSide of ["north", "south", "east"]) {
            const shop = createShop(entranceSide);
            expect(shop.spriteFlipX).withContext(entranceSide).toBe(false);
            expect(shop.keeperFlipX).withContext(entranceSide).toBe(false);
        }

        const leftFacing = createShop("west");
        expect(leftFacing.spriteFlipX).toBe(true);
        expect(leftFacing.keeperFlipX).toBe(true);
    });

    it("draws the keeper over the counter only when facing up", function () {
        expect(createShop("north").keeperInFront).toBe(true);
        for (const entranceSide of ["south", "east", "west"]) {
            expect(createShop(entranceSide).keeperInFront)
                .withContext(entranceSide)
                .toBe(false);
        }
    });

    it("keeps the counter on the floor against the far wall", function () {
        const referenceRoom = DungeonRooms.createRoom(
            DungeonRooms.layouts.ShopRoom,
            ["north"]
        );
        const innerMin = referenceRoom.gridCellSize;
        const innerMax = referenceRoom.width - referenceRoom.gridCellSize;

        const expectedWalls = {
            north: (shop) => shop.ypos + shop.height === innerMax,
            south: (shop) => shop.ypos === innerMin,
            east: (shop) => shop.xpos === innerMin,
            west: (shop) => shop.xpos + shop.width === innerMax
        };

        for (const [entranceSide, touchesWall] of Object.entries(expectedWalls)) {
            const shop = createShop(entranceSide);
            expect(touchesWall(shop)).withContext(entranceSide).toBe(true);
            expect(shop.xpos).withContext(entranceSide).toBeGreaterThanOrEqual(innerMin);
            expect(shop.ypos).withContext(entranceSide).toBeGreaterThanOrEqual(innerMin);
            expect(shop.xpos + shop.width).withContext(entranceSide)
                .toBeLessThanOrEqual(innerMax);
            expect(shop.ypos + shop.height).withContext(entranceSide)
                .toBeLessThanOrEqual(innerMax);
        }
    });

    it("requires a single entrance tunnel", function () {
        const room = DungeonRooms.createRoom(DungeonRooms.layouts.ShopRoom, []);
        expect(() => new Shop(room, { x: 0, y: 0 })).toThrowError(RangeError);
    });
});

describe("Shop offers", function () {
    afterEach(function () {
        GAME_INTERACT_REQUESTED = false;
        MENU_CHOICE_REQUESTED = null;
    });

    function createShop() {
        const room = DungeonRooms.createRoom(DungeonRooms.layouts.ShopRoom, ["north"]);
        return new Shop(room, { x: 0, y: 0 });
    }

    function createPlayer(gold) {
        const player = new Player(MageClass.FIREMAGE);
        player.gold = gold;
        return player;
    }

    it("stocks potions, a key, and three item slots", function () {
        const shop = createShop();
        const offers = shop.offers.map((offer) => [offer.price, offer.remaining, offer.stock]);

        expect(offers.length).toBe(6);
        expect(offers[0]).toEqual([20, 3, 3]);
        expect(offers[1]).toEqual([20, 3, 3]);
        expect(offers[2]).toEqual([30, 1, 1]);
        expect(offers[3]).toEqual([30, 1, 1]);
        expect(offers[4]).toEqual([50, 1, 1]);
        expect(offers[5]).toEqual([50, 1, 1]);
        expect(shop.interactable).toBe(true);
    });

    it("sells a potion for 20 gold", function () {
        const shop = createShop();
        const player = createPlayer(100);

        expect(shop.buy(0, player)).toBe(true);
        expect(player.gold).toBe(80);
        expect(player.healthPotion).toBe(1);
        expect(shop.offers[0].remaining).toBe(2);
    });

    it("caps each potion type at three purchases", function () {
        const shop = createShop();
        const player = createPlayer(100);

        expect(shop.buy(1, player)).toBe(true);
        expect(shop.buy(1, player)).toBe(true);
        expect(shop.buy(1, player)).toBe(true);
        expect(player.gold).toBe(40);
        expect(player.manaPotion).toBe(3);

        expect(shop.buy(1, player)).toBe(false);
        expect(player.gold).toBe(40);
        expect(player.manaPotion).toBe(3);
    });

    it("refuses purchases the player cannot afford", function () {
        const shop = createShop();
        const player = createPlayer(10);

        expect(shop.buy(2, player)).toBe(false);
        expect(player.gold).toBe(10);
        expect(player.keys).toBe(0);
        expect(shop.offers[2].remaining).toBe(1);
        expect(shop.notice).toBe("Not enough gold");
    });

    it("sells one key for 30 gold", function () {
        const shop = createShop();
        const player = createPlayer(60);

        expect(shop.buy(2, player)).toBe(true);
        expect(player.gold).toBe(30);
        expect(player.keys).toBe(1);

        expect(shop.buy(2, player)).toBe(false);
        expect(shop.notice).toBe("Sold out");
    });

    it("sells a Scroll of Knowledge for 30 gold", function () {
        const shop = createShop();
        const player = createPlayer(60);

        expect(shop.buy(3, player)).toBe(true);
        expect(player.gold).toBe(30);
        expect(shop.offers[3].remaining).toBe(0);
        expect(shop.receivedScroll instanceof Scroll).toBe(true);
        expect(shop.receivedScroll.moves.length).toBe(3);
        expect(shop.buy(3, player)).toBe(false);
        expect(player.gold).toBe(30);
    });

    it("opens scroll choices after buying a scroll", function () {
        const shop = createShop();
        const player = createPlayer(60);
        const controller = new PlayerController(player);
        controller.shopMenu = shop;
        MENU_CHOICE_REQUESTED = 4;

        controller.update(null);

        expect(controller.shopMenu).toBeNull();
        expect(controller.scrollMenu).not.toBeNull();
        expect(controller.scrollMenu.moves.length).toBe(3);

        const chosen = controller.scrollMenu.moves[0];
        MENU_CHOICE_REQUESTED = 1;
        controller.updateScrollMenu();

        expect(controller.scrollMenu).toBeNull();
        expect(player.learnedMoves.some((move) => move.id === chosen.id))
            .toBe(true);
    });

    it("sells real gear items in the item slots once each", function () {
        inventory.set(Melee, null);
        inventory.set(Magic, null);
        inventory.set(Armor, null);
        const shop = createShop();
        const player = createPlayer(100);
        const weaponOffer = shop.offers[4];
        const armorOffer = shop.offers[5];

        expect(weaponOffer.label).not.toContain("Placeholder");
        expect(armorOffer.label).not.toContain("Placeholder");
        expect(weaponOffer.item instanceof Weapon).toBe(true);
        expect(armorOffer.item instanceof Armor).toBe(true);
        expect(weaponOffer.label).toBe(weaponOffer.item.getName());
        expect(armorOffer.label).toBe(armorOffer.item.getName());

        expect(shop.buy(4, player)).toBe(true);
        expect(player.gold).toBe(50);
        expect(shop.offers[4].remaining).toBe(0);
        const weaponSlot = weaponOffer.item.itemType === Melee ? Melee : Magic;
        expect(inventory.get(weaponSlot)).toBe(weaponOffer.item);
        expect(shop.buy(4, player)).toBe(false);

        expect(shop.buy(5, player)).toBe(true);
        expect(player.gold).toBe(0);
        expect(inventory.get(Armor)).toBe(armorOffer.item);
        expect(shop.offers[5].remaining).toBe(0);
    });
});
